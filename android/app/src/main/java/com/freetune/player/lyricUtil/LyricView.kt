package com.freetune.player.lyricUtil

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.DisplayMetrics
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext

/**
 * 桌面歌词玻璃卡片（FreeTune 二创）
 *
 * 设计要点：
 * - 用 WindowManager 悬浮窗承载一张暖阳风格玻璃卡片，可自由拖拽。
 * - 两种形态：展开（控制栏 + 歌词）与收起（仅歌词 + 一枚极小的锁定按钮）。
 * - 展开后若无操作 5 秒自动收起，避免遮挡手机；点歌词重新展开。
 * - 锁定态下点歌词不展开，须先点锁定按钮解锁（防止误触，如游戏中）。
 * - 控制栏：收藏 / 上一首 / 播放暂停 / 下一首 / 设置；所有动作通过
 *   emitDeviceEvent("DesktopLyricControl", {action}) 回调 JS 执行。
 *
 * 说明：本类不再继承 Activity（旧实现继承 Activity 是无意义的写法），
 * 改为纯 View 容器，生命周期完全由 LyricUtilModule 管理。
 */
@SuppressLint("InflateParams", "ViewConstructor")
class LyricView(private val reactContext: ReactApplicationContext) {

    companion object {
        private const val EVENT = "DesktopLyricControl"
        private const val AUTO_HIDE_MS = 5000L
        private const val TOUCH_SLOP_DP = 6f
    }

    private val windowManager: WindowManager =
        reactContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val mainHandler = Handler(Looper.getMainLooper())

    private var layoutParams: WindowManager.LayoutParams? = null
    private var root: LinearLayout? = null
    private var controlRow: LinearLayout? = null
    private var lyricText: TextView? = null
    private var lockBtn: TextView? = null

    private var windowWidth = 0
    private var windowHeight = 0

    // ---- 可配置状态 ----
    private var lyricColor = "#4A3628"
    private var lyricFontSize = 16f
    private var cardOpacity = 0.84f
    private var textAlign = Gravity.CENTER
    private var isFavorite = false
    private var isPlaying = true
    private var locked = false

    // ---- 交互状态 ----
    private var expanded = true
    private var added = false
    private var dragging = false
    private var downRawX = 0f
    private var downRawY = 0f
    private var startX = 0
    private var startY = 0

    private data class Btn(val action: String, val view: TextView)
    private val buttons = mutableListOf<Btn>()

    private val autoHideRunnable = Runnable {
        if (added && expanded && !dragging && !locked) {
            expanded = false
            applyExpandedState()
        }
    }

    private fun dp(value: Float): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP, value, reactContext.resources.displayMetrics,
    ).toInt()

    private fun sp(value: Float): Float = value

    private fun rgba2argb(color: String): Int {
        // 兼容 #RRGGBBAA 与 #AARRGGBB / #RRGGBB
        val hex = color.removePrefix("#")
        return try {
            when (hex.length) {
                6 -> Color.parseColor("#FF$hex")
                8 -> {
                    // 项目里旧配置存的是 RRGGBBAA
                    val a = hex.substring(6, 8)
                    val rgb = hex.substring(0, 6)
                    Color.parseColor("#$a$rgb")
                }
                else -> Color.parseColor("#$hex")
            }
        } catch (e: Exception) {
            Color.parseColor("#FF4A3628")
        }
    }

    private fun applyCardBackground() {
        val bg = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(18f).toFloat()
            val a = (cardOpacity.coerceIn(0.15f, 1f) * 255).toInt()
            // 卡片底固定暖奶油色（暖阳主题 surface），保证任意壁纸都清晰
            setColor(Color.argb(a, 0xFB, 0xF6, 0xEF))
            setStroke(dp(1f), Color.argb((a * 0.5f).toInt(), 0xFF, 0xFF, 0xFF))
        }
        root?.background = bg
    }

    private fun makeButton(label: String, action: String): TextView {
        return TextView(reactContext).apply {
            text = label
            textSize = sp(18f)
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#FF6B3F1F"))
            val bg = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#1A6B3F1F"))
            }
            background = bg
            val size = dp(34f)
            layoutParams = LinearLayout.LayoutParams(size, size).apply {
                marginStart = dp(4f)
                marginEnd = dp(4f)
            }
        }.also { buttons.add(Btn(action, it)) }
    }

    private fun buildView(initText: String?) {
        root = LinearLayout(reactContext).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            val pad = dp(10f)
            setPadding(pad, dp(8f), pad, dp(8f))
        }

        // 顶部行：拖拽提示点 + 锁定按钮（两种形态都显示锁定按钮）
        val topRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }
        lockBtn = TextView(reactContext).apply {
            textSize = sp(14f)
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#FF6B3F1F"))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { marginStart = dp(4f) }
        }
        topRow.addView(lockBtn)
        root?.addView(topRow)

        // 控制栏（展开时显示）
        controlRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }
        controlRow?.addView(makeButton("♡", "favorite"))   // 收藏
        controlRow?.addView(makeButton("⏮", "prev"))       // 上一首
        controlRow?.addView(makeButton("▶", "playPause"))  // 播放/暂停
        controlRow?.addView(makeButton("⏭", "next"))       // 下一首
        controlRow?.addView(makeButton("⚙", "settings"))   // 设置
        root?.addView(controlRow)

        // 歌词文本
        lyricText = TextView(reactContext).apply {
            text = initText ?: "FreeTune"
            setTextColor(rgba2argb(lyricColor))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize)
            gravity = textAlign or Gravity.CENTER_VERTICAL
            maxLines = 2
            ellipsize = android.text.TextUtils.TruncateAt.END
            // 轻微描边阴影，保证任意壁纸可读
            setShadowLayer(dp(2f).toFloat(), 0f, 0f, Color.argb(120, 0, 0, 0))
            layoutParams = LinearLayout.LayoutParams(
                dp(220f),
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                topMargin = dp(6f)
                gravity = Gravity.CENTER
            }
        }
        root?.addView(lyricText)

        applyCardBackground()
        updateLockIcon()
        updatePlayIcon()
        updateFavoriteIcon()
        applyExpandedState()

        root?.setOnTouchListener { _, event -> handleTouch(event) }
    }

    private fun handleTouch(event: MotionEvent): Boolean {
        val lp = layoutParams ?: return false
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downRawX = event.rawX
                downRawY = event.rawY
                startX = lp.x
                startY = lp.y
                dragging = false
                resetAutoHide()
                return true // 自己接管，手动做点击命中
            }
            MotionEvent.ACTION_MOVE -> {
                if (locked) return true
                val dx = event.rawX - downRawX
                val dy = event.rawY - downRawY
                if (!dragging && (kotlin.math.abs(dx) > dp(TOUCH_SLOP_DP) || kotlin.math.abs(dy) > dp(TOUCH_SLOP_DP))) {
                    dragging = true
                }
                if (dragging) {
                    lp.x = (startX + dx).toInt()
                    lp.y = (startY + dy).toInt()
                    runCatching { windowManager.updateViewLayout(root, lp) }
                    resetAutoHide()
                }
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (dragging) {
                    dragging = false
                    return true
                }
                // 未拖动 → 当作点击，手动命中按钮
                val action = hitTest(event.rawX, event.rawY)
                if (action != null) {
                    performAction(action)
                } else {
                    onLyricAreaTap()
                }
                resetAutoHide()
                return true
            }
        }
        return false
    }

    private fun hitTest(x: Float, y: Float): String? {
        for (btn in buttons) {
            if (btn.view.visibility != View.VISIBLE) continue
            val loc = IntArray(2)
            btn.view.getLocationOnScreen(loc)
            if (x >= loc[0] && x <= loc[0] + btn.view.width &&
                y >= loc[1] && y <= loc[1] + btn.view.height
            ) {
                return btn.action
            }
        }
        return null
    }

    private fun onLyricAreaTap() {
        if (!expanded) {
            if (locked) {
                emit("lockedTap")
                return
            }
            expanded = true
            applyExpandedState()
        }
        resetAutoHide()
    }

    private fun performAction(action: String) {
        when (action) {
            "lock" -> {
                locked = !locked
                updateLockIcon()
                if (locked) {
                    expanded = false
                    applyExpandedState()
                }
                val args = Arguments.createMap().apply {
                    putString("action", "lockChanged")
                    putBoolean("locked", locked)
                }
                reactContext.emitDeviceEvent(EVENT, args)
            }
            else -> emit(action)
        }
        resetAutoHide()
    }

    private fun emit(action: String) {
        reactContext.emitDeviceEvent(
            EVENT,
            Arguments.createMap().apply { putString("action", action) },
        )
    }

    private fun resetAutoHide() {
        mainHandler.removeCallbacks(autoHideRunnable)
        if (expanded && !locked) {
            mainHandler.postDelayed(autoHideRunnable, AUTO_HIDE_MS)
        }
    }

    private fun applyExpandedState() {
        controlRow?.visibility = if (expanded) View.VISIBLE else View.GONE
        applyCardBackground()
    }

    private fun updateLockIcon() {
        lockBtn?.text = if (locked) "🔒" else "🔓"
    }

    private fun updatePlayIcon() {
        buttons.firstOrNull { it.action == "playPause" }?.view?.text =
            if (isPlaying) "⏸" else "▶"
    }

    private fun updateFavoriteIcon() {
        buttons.firstOrNull { it.action == "favorite" }?.view?.text =
            if (isFavorite) "♥" else "♡"
    }

    // ================= 对外 API（供 LyricUtilModule 调用）=================

    fun showLyricWindow(initText: String?, options: Map<String, Any>) {
        mainHandler.post {
            try {
                (options["color"] as? String)?.let { lyricColor = it }
                (options["fontSize"] as? Number)?.let { lyricFontSize = it.toFloat() }
                (options["opacity"] as? Number)?.let { cardOpacity = it.toFloat() }
                (options["align"] as? Number)?.let { textAlign = it.toInt() }

                if (!added) {
                    val metrics = DisplayMetrics()
                    @Suppress("DEPRECATION")
                    windowManager.defaultDisplay.getMetrics(metrics)
                    windowWidth = metrics.widthPixels
                    windowHeight = metrics.heightPixels

                    layoutParams = WindowManager.LayoutParams().apply {
                        type = if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O)
                            WindowManager.LayoutParams.TYPE_SYSTEM_ALERT
                        else
                            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        width = dp(248f)
                        height = WindowManager.LayoutParams.WRAP_CONTENT
                        gravity = Gravity.TOP or Gravity.START
                        flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        format = PixelFormat.TRANSLUCENT
                    }

                    // 默认位置：屏幕底部往上三分之一（即 y ≈ 66% 屏高），水平居中
                    val topPct = (options["topPercent"] as? Number)?.toDouble() ?: 0.66
                    val leftPct = (options["leftPercent"] as? Number)?.toDouble() ?: 0.5
                    layoutParams?.x = (leftPct * (windowWidth - layoutParams!!.width)).toInt().coerceAtLeast(0)
                    layoutParams?.y = (topPct * windowHeight).toInt()
                        .coerceIn(0, (windowHeight - dp(120f)).coerceAtLeast(0))

                    buildView(initText)
                    windowManager.addView(root, layoutParams)
                    added = true
                    expanded = true
                    applyExpandedState()
                    resetAutoHide()
                } else {
                    initText?.let { setText(it) }
                }
            } catch (e: Exception) {
                hideLyricWindow()
                throw e
            }
        }
    }

    fun hideLyricWindow() {
        mainHandler.post {
            mainHandler.removeCallbacks(autoHideRunnable)
            if (added) {
                runCatching { windowManager.removeView(root) }
                added = false
            }
            root = null
            controlRow = null
            lyricText = null
            lockBtn = null
            buttons.clear()
            layoutParams = null
        }
    }

    fun setText(text: String) {
        mainHandler.post { lyricText?.text = text }
    }

    fun setAlign(gravity: Int) {
        mainHandler.post {
            textAlign = gravity
            lyricText?.gravity = gravity or Gravity.CENTER_VERTICAL
        }
    }

    fun setTopPercent(pct: Double) {
        mainHandler.post {
            val lp = layoutParams ?: return@post
            lp.y = (pct.coerceIn(0.0, 1.0) * windowHeight).toInt()
            runCatching { windowManager.updateViewLayout(root, lp) }
        }
    }

    fun setLeftPercent(pct: Double) {
        mainHandler.post {
            val lp = layoutParams ?: return@post
            lp.x = (pct.coerceIn(0.0, 1.0) * (windowWidth - lp.width)).toInt()
            runCatching { windowManager.updateViewLayout(root, lp) }
        }
    }

    fun setColors(textColor: String?, backgroundColor: String?) {
        mainHandler.post {
            textColor?.let {
                lyricColor = it
                lyricText?.setTextColor(rgba2argb(it))
            }
            backgroundColor?.let {
                // 保留兼容：旧接口把背景色写进来时映射为卡片底色透明度不变
            }
            applyCardBackground()
        }
    }

    fun setWidth(pct: Double) {
        mainHandler.post {
            val lp = layoutParams ?: return@post
            lp.width = (pct.coerceIn(0.3, 1.0) * windowWidth).toInt().coerceAtMost(dp(360f))
            runCatching { windowManager.updateViewLayout(root, lp) }
        }
    }

    fun setFontSize(fontSize: Float) {
        mainHandler.post {
            lyricFontSize = fontSize
            lyricText?.setTextSize(TypedValue.COMPLEX_UNIT_SP, fontSize)
        }
    }

    /** 桌面歌词样式：歌词颜色 / 字号 / 卡片透明度 */
    fun setDesktopStyle(color: String?, fontSize: Float?, opacity: Float?) {
        mainHandler.post {
            color?.let {
                lyricColor = it
                lyricText?.setTextColor(rgba2argb(it))
            }
            fontSize?.let {
                lyricFontSize = it
                lyricText?.setTextSize(TypedValue.COMPLEX_UNIT_SP, it)
            }
            opacity?.let { cardOpacity = it }
            applyCardBackground()
        }
    }

    fun setPlaying(playing: Boolean) {
        mainHandler.post {
            isPlaying = playing
            updatePlayIcon()
        }
    }

    fun setFavorite(favorite: Boolean) {
        mainHandler.post {
            isFavorite = favorite
            updateFavoriteIcon()
        }
    }

    fun setLocked(lock: Boolean) {
        mainHandler.post {
            locked = lock
            updateLockIcon()
            if (lock) {
                expanded = false
                applyExpandedState()
            }
        }
    }

    /** 主动展开卡片（锁定时不展开） */
    fun expand() {
        mainHandler.post {
            if (locked) return@post
            expanded = true
            applyExpandedState()
            resetAutoHide()
        }
    }
}
