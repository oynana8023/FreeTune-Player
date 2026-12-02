package com.freetune.player.lyricUtil

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.DisplayMetrics
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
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
 * 稳定性约定（重要）：悬浮窗是辅助功能，任何异常都不得导致主 App 崩溃。
 * 所有异步 UI 操作统一走 postSafe，异常在此被吞掉并记日志，绝不逃逸到主线程。
 */
@SuppressLint("InflateParams", "ViewConstructor")
class LyricView(private val reactContext: ReactApplicationContext) {

    companion object {
        private const val TAG = "FreeTuneLyric"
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

    /**
     * 所有异步 UI 操作的统一入口：任何异常都在这里被捕获记录，
     * 绝不允许逃逸到主线程导致进程崩溃。
     */
    private fun postSafe(action: () -> Unit) {
        mainHandler.post {
            try {
                action()
            } catch (t: Throwable) {
                Log.e(TAG, "async operation failed", t)
            }
        }
    }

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

        controlRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }
        controlRow?.addView(makeButton("♡", "favorite"))
        controlRow?.addView(makeButton("⏮", "prev"))
        controlRow?.addView(makeButton("▶", "playPause"))
        controlRow?.addView(makeButton("⏭", "next"))
        controlRow?.addView(makeButton("⚙", "settings"))
        root?.addView(controlRow)

        lyricText = TextView(reactContext).apply {
            text = initText ?: "FreeTune"
            setTextColor(rgba2argb(lyricColor))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize)
            gravity = textAlign or Gravity.CENTER_VERTICAL
            maxLines = 2
            ellipsize = android.text.TextUtils.TruncateAt.END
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
                return true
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
                val action = hitTest(event.rawX, event.rawY)
                if (action != null) performAction(action) else onLyricAreaTap()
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
                runCatching { reactContext.emitDeviceEvent(EVENT, args) }
            }
            else -> emit(action)
        }
        resetAutoHide()
    }

    private fun emit(action: String) {
        runCatching {
            reactContext.emitDeviceEvent(
                EVENT,
                Arguments.createMap().apply { putString("action", action) },
            )
        }.onFailure { Log.w(TAG, "emit failed", it) }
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
        postSafe {
            // 无悬浮窗权限时静默跳过，绝不崩溃
            if (!Settings.canDrawOverlays(reactContext)) {
                Log.w(TAG, "no overlay permission, skip showing lyric card")
                return@postSafe
            }
            (options["color"] as? String)?.let { lyricColor = it }
            (options["fontSize"] as? Number)?.let { lyricFontSize = it.toFloat() }
            (options["opacity"] as? Number)?.let { cardOpacity = it.toFloat() }
            (options["align"] as? Number)?.let { textAlign = it.toInt() }

            if (!added) {
                val metrics = DisplayMetrics()
                try {
                    @Suppress("DEPRECATION")
                    windowManager.defaultDisplay.getMetrics(metrics)
                    windowWidth = metrics.widthPixels
                    windowHeight = metrics.heightPixels
                } catch (e: Exception) {
                    Log.w(TAG, "getMetrics failed, use resources fallback", e)
                    windowWidth = reactContext.resources.displayMetrics.widthPixels
                    windowHeight = reactContext.resources.displayMetrics.heightPixels
                }
                if (windowWidth <= 0 || windowHeight <= 0) {
                    Log.w(TAG, "invalid display size, skip")
                    return@postSafe
                }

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

                val topPct = (options["topPercent"] as? Number)?.toDouble() ?: 0.66
                val leftPct = (options["leftPercent"] as? Number)?.toDouble() ?: 0.5
                val lp = layoutParams
                if (lp == null) {
                    Log.w(TAG, "layoutParams null, skip")
                    return@postSafe
                }
                lp.x = (leftPct * (windowWidth - lp.width)).toInt().coerceAtLeast(0)
                lp.y = (topPct * windowHeight).toInt()
                    .coerceIn(0, (windowHeight - dp(120f)).coerceAtLeast(0))

                buildView(initText)
                val view = root
                if (view == null) {
                    Log.w(TAG, "buildView returned null, skip")
                    return@postSafe
                }
                try {
                    windowManager.addView(view, lp)
                } catch (e: Exception) {
                    Log.w(TAG, "addView failed, skip lyric card", e)
                    runCatching { windowManager.removeView(view) }
                    root = null
                    controlRow = null
                    lyricText = null
                    lockBtn = null
                    buttons.clear()
                    layoutParams = null
                    added = false
                    return@postSafe
                }
                added = true
                expanded = true
                applyExpandedState()
                resetAutoHide()
            } else {
                initText?.let { setText(it) }
            }
        }
    }

    fun hideLyricWindow() {
        postSafe {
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
        postSafe { lyricText?.text = text }
    }

    fun setAlign(gravity: Int) {
        postSafe {
            textAlign = gravity
            lyricText?.gravity = gravity or Gravity.CENTER_VERTICAL
        }
    }

    fun setTopPercent(pct: Double) {
        postSafe {
            val lp = layoutParams ?: return@postSafe
            lp.y = (pct.coerceIn(0.0, 1.0) * windowHeight).toInt()
            runCatching { windowManager.updateViewLayout(root, lp) }
        }
    }

    fun setLeftPercent(pct: Double) {
        postSafe {
            val lp = layoutParams ?: return@postSafe
            lp.x = (pct.coerceIn(0.0, 1.0) * (windowWidth - lp.width)).toInt()
            runCatching { windowManager.updateViewLayout(root, lp) }
        }
    }

    fun setColors(textColor: String?, backgroundColor: String?) {
        postSafe {
            textColor?.let {
                lyricColor = it
                lyricText?.setTextColor(rgba2argb(it))
            }
            applyCardBackground()
        }
    }

    fun setWidth(pct: Double) {
        postSafe {
            val lp = layoutParams ?: return@postSafe
            lp.width = (pct.coerceIn(0.3, 1.0) * windowWidth).toInt().coerceAtMost(dp(360f))
            runCatching { windowManager.updateViewLayout(root, lp) }
        }
    }

    fun setFontSize(fontSize: Float) {
        postSafe {
            if (!fontSize.isNaN() && !fontSize.isInfinite() && fontSize > 0f) {
                lyricFontSize = fontSize
                lyricText?.setTextSize(TypedValue.COMPLEX_UNIT_SP, fontSize)
            }
        }
    }

    /** 桌面歌词样式：歌词颜色 / 字号 / 卡片透明度 */
    fun setDesktopStyle(color: String?, fontSize: Float?, opacity: Float?) {
        postSafe {
            color?.let {
                lyricColor = it
                lyricText?.setTextColor(rgba2argb(it))
            }
            fontSize?.let {
                if (!it.isNaN() && !it.isInfinite() && it > 0f) {
                    lyricFontSize = it
                    lyricText?.setTextSize(TypedValue.COMPLEX_UNIT_SP, it)
                }
            }
            opacity?.let { if (!it.isNaN() && !it.isInfinite()) cardOpacity = it }
            applyCardBackground()
        }
    }

    fun setPlaying(playing: Boolean) {
        postSafe {
            isPlaying = playing
            updatePlayIcon()
        }
    }

    fun setFavorite(favorite: Boolean) {
        postSafe {
            isFavorite = favorite
            updateFavoriteIcon()
        }
    }

    fun setLocked(lock: Boolean) {
        postSafe {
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
        postSafe {
            if (locked) return@postSafe
            expanded = true
            applyExpandedState()
            resetAutoHide()
        }
    }
}
