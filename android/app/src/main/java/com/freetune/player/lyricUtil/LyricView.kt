package com.freetune.player.lyricUtil

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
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
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext

/**
 * 桌面歌词玻璃卡片（FreeTune 二创 · 暖阳风格）
 *
 * 布局骨架参照目标样式，视觉全部使用 FreeTune 暖阳设计系统：
 * - 顶部：左侧标识 + 右侧关闭 ×
 * - 中部：原文歌词（主色）+ 译文歌词（次色，仅歌曲有译文且开启翻译时显示）
 * - 控制栏：锁定 / 上一首 / 播放暂停 / 下一首 / 设置（设置带 NEW 红点）
 * - 设置区（点设置按钮在卡片内展开）：预设配色圆点 / 自定义色 / 透明度 /
 *   字号 A- A+ / 双行切换
 * - 展开后 5 秒无操作自动收起，只留双行歌词；点歌词重新展开（锁定态需先解锁）
 *
 * 所有动作通过 emitDeviceEvent("DesktopLyricControl", {action, ...}) 回调 JS。
 *
 * 稳定性约定：悬浮窗是辅助功能，任何异常都不得导致主 App 崩溃。
 * 所有异步 UI 操作统一走 postSafe，异常在此被吞掉并记日志，绝不逃逸到主线程。
 */
@SuppressLint("InflateParams", "ViewConstructor")
class LyricView(private val reactContext: ReactApplicationContext) {

    companion object {
        private const val TAG = "FreeTuneLyric"
        private const val EVENT = "DesktopLyricControl"
        private const val AUTO_HIDE_MS = 5000L
        private const val TOUCH_SLOP_DP = 6f

        // 暖阳预设配色：每套 = [原文色, 译文色]
        // 默认暖阳杏橙 + 奶油白，其余为暖阳系衍生色，均带浅色译文保证任意壁纸清晰。
        private val PRESETS = arrayOf(
            arrayOf("#F0A26E", "#FFF3E6"), // 暖阳（默认）
            arrayOf("#FF9E9E", "#FFE8E8"), // 蜜桃
            arrayOf("#7FD1B9", "#E8FFF7"), // 薄荷
            arrayOf("#6FBEE5", "#E6F6FF"), // 晴空
            arrayOf("#B39DDB", "#F0EAFF"), // 薰衣草
            arrayOf("#DF7B45", "#FBE3C6"), // 暖棕
        )
    }

    private val windowManager: WindowManager =
        reactContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val mainHandler = Handler(Looper.getMainLooper())

    private var layoutParams: WindowManager.LayoutParams? = null
    private var root: LinearLayout? = null
    private var controlRow: LinearLayout? = null
    private var settingsPanel: LinearLayout? = null
    private var presetTabBtn: TextView? = null
    private var customTabBtn: TextView? = null
    private var presetRow: LinearLayout? = null
    private var customRow: LinearLayout? = null
    private var topRow: LinearLayout? = null
    private var unlockBar: TextView? = null
    private var lyricOriginal: TextView? = null
    private var lyricTranslation: TextView? = null
    private var dualLineBtn: TextView? = null
    private var opacityLabel: TextView? = null
    private var sizeLabel: TextView? = null

    private var windowWidth = 0
    private var windowHeight = 0

    // ---- 可配置状态（暖阳默认） ----
    private var lyricColor = "#F0A26E"
    private var translationColor = "#FFF3E6"
    private var lyricFontSize = 16f
    private var cardOpacity = 0.78f
    private var presetIndex = 0
    private var dualLine = false
    private var hasTranslation = false
    private var originalText = "FreeTune"
    private var translationText = ""

    private var isPlaying = true
    private var locked = false
    private var settingsOpen = false

    // ---- 交互状态 ----
    private var expanded = true
    private var added = false
    private var dragging = false
    private var downRawX = 0f
    private var downRawY = 0f
    private var startX = 0
    private var startY = 0

    // ---- i18n 文案（由 JS 在 show 时传入，默认中文） ----
    private var textPreset = "预设配色"
    private var textCustom = "自定义色"
    private var textOpacity = "透明度"
    private var textDual = "双行"
    private var textOriginalColor = "原文颜色"
    private var textTranslationColor = "译文颜色"
    private var textCustomHint = "选择下方颜色项进行修改"

    private data class Btn(val action: String, val view: TextView)
    private val buttons = mutableListOf<Btn>()

    /** 所有异步 UI 操作的统一入口：异常在此被吞掉，绝不逃逸到主线程。 */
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
            Color.parseColor("#FFF0A26E")
        }
    }

    private fun applyCardBackground() {
        if (!expanded) {
            // 收起态：完全透明无背景、无边框，只留歌词文字
            root?.background = null
            root?.setPadding(0, 0, 0, 0)
            return
        }
        root?.setPadding(dp(10f), dp(8f), dp(10f), dp(10f))
        val bg = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(18f).toFloat()
            val a = (cardOpacity.coerceIn(0.15f, 1f) * 255).toInt()
            setColor(Color.argb(a, 0xFB, 0xF6, 0xEF))
            setStroke(dp(1f), Color.argb((a * 0.5f).toInt(), 0xFF, 0xFF, 0xFF))
        }
        root?.background = bg
    }

    // ---------- 视图构建 ----------

    private fun makeButton(label: String, action: String, sizeDp: Float = 34f): TextView {
        return TextView(reactContext).apply {
            text = label
            textSize = sp(18f)
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#FF6B3F1F"))
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#1A6B3F1F"))
            }
            val size = dp(sizeDp)
            layoutParams = LinearLayout.LayoutParams(size, size).apply {
                marginStart = dp(4f)
                marginEnd = dp(4f)
            }
        }.also { buttons.add(Btn(action, it)) }
    }

    private fun makeTextBtn(label: String): TextView = TextView(reactContext).apply {
        text = label
        textSize = sp(12f)
        gravity = Gravity.CENTER
        setTextColor(Color.parseColor("#FF6B3F1F"))
        setPadding(dp(10f), dp(5f), dp(10f), dp(5f))
        background = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(10f).toFloat()
            setColor(Color.parseColor("#26DF7B45"))
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply { marginStart = dp(6f); marginEnd = dp(6f) }
    }

    private fun buildView(initText: String?) {
        originalText = initText ?: "FreeTune"

        root = LinearLayout(reactContext).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(10f), dp(8f), dp(10f), dp(10f))
        }

        // ---- 顶部行：仅展开态显示的关闭按钮（音符标识已移除）----
        topRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }
        val closeBtn = TextView(reactContext).apply {
            text = "×"
            textSize = sp(20f)
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#FF6B3F1F"))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }.also { buttons.add(Btn("close", it)) }
        topRow?.addView(closeBtn)
        root?.addView(topRow)

        // ---- 解锁条：仅锁定态点歌词时短暂出现，明确的「点此解锁」入口 ----
        unlockBar = TextView(reactContext).apply {
            text = "🔓  点此解锁"
            textSize = sp(13f)
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setPadding(dp(16f), dp(8f), dp(16f), dp(8f))
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = dp(16f).toFloat()
                setColor(Color.parseColor("#CC6B3F1F"))
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                topMargin = dp(4f)
                bottomMargin = dp(4f)
            }
            visibility = View.GONE
        }
        buttons.add(Btn("unlock", unlockBar!!))
        root?.addView(unlockBar)

        // ---- 双行歌词 ----
        lyricOriginal = TextView(reactContext).apply {
            text = originalText
            setTextColor(rgba2argb(lyricColor))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize + 3f)
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            maxLines = 2
            ellipsize = android.text.TextUtils.TruncateAt.END
            setShadowLayer(dp(3f).toFloat(), 0f, 0f, Color.argb(160, 0, 0, 0))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(6f) }
        }
        root?.addView(lyricOriginal)

        lyricTranslation = TextView(reactContext).apply {
            text = translationText
            setTextColor(rgba2argb(translationColor))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize)
            gravity = Gravity.CENTER
            maxLines = 2
            ellipsize = android.text.TextUtils.TruncateAt.END
            setShadowLayer(dp(3f).toFloat(), 0f, 0f, Color.argb(160, 0, 0, 0))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(2f) }
        }
        root?.addView(lyricTranslation)

        // ---- 控制栏 ----
        controlRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(8f) }
        }
        controlRow?.addView(makeButton("🔓", "lock"))
        controlRow?.addView(makeButton("⏮", "prev"))
        controlRow?.addView(makeButton("▶", "playPause"))
        controlRow?.addView(makeButton("⏭", "next"))
        // 设置按钮 + NEW 红点
        val settingsWrap = FrameLayout(reactContext).apply {
            layoutParams = LinearLayout.LayoutParams(dp(38f), dp(38f)).apply {
                marginStart = dp(4f); marginEnd = dp(4f)
            }
        }
        val settingsBtn = makeButton("⚙", "settings", 34f).apply {
            layoutParams = LinearLayout.LayoutParams(dp(34f), dp(34f))
        }
        settingsWrap.addView(settingsBtn)
        val newDot = TextView(reactContext).apply {
            text = "NEW"
            textSize = sp(7f)
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#FFF05A4E"))
            }
            layoutParams = FrameLayout.LayoutParams(dp(24f), dp(13f)).apply {
                gravity = Gravity.TOP or Gravity.END
            }
        }
        settingsWrap.addView(newDot)
        controlRow?.addView(settingsWrap)
        root?.addView(controlRow)

        // ---- 设置区（卡片内嵌） ----
        settingsPanel = LinearLayout(reactContext).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(8f) }
        }
        buildSettingsPanel()
        root?.addView(settingsPanel)

        applyCardBackground()
        updateLockIcon()
        updatePlayIcon()
        updateDualLine()
        updateOpacityLabel()
        updateSizeLabel()
        applyExpandedState()

        root?.setOnTouchListener { _, event -> handleTouch(event) }
    }

    private fun buildSettingsPanel() {
        val panel = settingsPanel ?: return

        // Tab 行：预设配色 / 自定义色
        val tabRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
        }
        presetTabBtn = makeTextBtn(textPreset)
        customTabBtn = makeTextBtn(textCustom)
        tabRow.addView(presetTabBtn)
        tabRow.addView(customTabBtn)
        panel.addView(tabRow)

        // 预设配色圆点行
        presetRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(8f) }
        }
        for (i in PRESETS.indices) {
            val dot = TextView(reactContext).apply {
                text = ""
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(rgba2argb(PRESETS[i][0]))
                    setStroke(dp(2f), Color.WHITE)
                }
                layoutParams = LinearLayout.LayoutParams(dp(30f), dp(30f)).apply {
                    marginStart = dp(5f); marginEnd = dp(5f)
                }
                setOnClickListener { runCatching { applyPreset(i) } }
            }
            presetRow?.addView(dot)
        }
        panel.addView(presetRow)

        // 自定义色行：原文颜色 / 译文颜色（点击通知 JS 打开取色器）
        customRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(8f) }
        }
        val originalColorBtn = makeTextBtn(textOriginalColor).apply {
            setOnClickListener { runCatching { emit("customColor", "original") } }
        }
        val translationColorBtn = makeTextBtn(textTranslationColor).apply {
            setOnClickListener { runCatching { emit("customColor", "translation") } }
        }
        customRow?.addView(originalColorBtn)
        customRow?.addView(translationColorBtn)
        panel.addView(customRow)

        // Tab 点击切换
        presetTabBtn?.setOnClickListener { runCatching { switchTab(true) } }
        customTabBtn?.setOnClickListener { runCatching { switchTab(false) } }
        updateTabUi()

        // 透明度行
        val opacityRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(10f) }
        }
        opacityLabel = TextView(reactContext).apply {
            text = "$textOpacity ${Math.round(cardOpacity * 100)}%"
            textSize = sp(12f)
            setTextColor(Color.parseColor("#FF6B3F1F"))
            layoutParams = LinearLayout.LayoutParams(dp(120f), LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        val opacitySeek = SeekBar(reactContext).apply {
            max = 85
            progress = ((cardOpacity - 0.15f) * 100).toInt().coerceIn(0, 85)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, p: Int, fromUser: Boolean) {
                    if (!fromUser) return
                    cardOpacity = (0.15f + p / 100f).coerceIn(0.15f, 1f)
                    updateOpacityLabel()
                    applyCardBackground()
                    emit("opacityChanged", cardOpacity.toDouble())
                }
                override fun onStartTrackingTouch(sb: SeekBar?) {}
                override fun onStopTrackingTouch(sb: SeekBar?) {}
            })
        }
        opacityRow.addView(opacityLabel)
        opacityRow.addView(opacitySeek)
        panel.addView(opacityRow)

        // 字号 + 双行 行
        val fontRow = LinearLayout(reactContext).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(6f) }
        }
        val minusBtn = makeTextBtn("A-").apply {
            setOnClickListener { runCatching { changeFontSize(-1f) } }
        }
        sizeLabel = makeTextBtn("${lyricFontSize.toInt()}").apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { marginStart = dp(6f); marginEnd = dp(6f) }
        }
        val plusBtn = makeTextBtn("A+").apply {
            setOnClickListener { runCatching { changeFontSize(1f) } }
        }
        dualLineBtn = makeTextBtn(textDual).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { marginStart = dp(12f) }
            setOnClickListener { runCatching { toggleDualLine() } }
        }
        fontRow.addView(minusBtn)
        fontRow.addView(sizeLabel)
        fontRow.addView(plusBtn)
        fontRow.addView(dualLineBtn)
        panel.addView(fontRow)
    }

    // ---------- 设置区交互 ----------

    private var presetTabActive = true

    private fun switchTab(preset: Boolean) {
        presetTabActive = preset
        presetRow?.visibility = if (preset) View.VISIBLE else View.GONE
        customRow?.visibility = if (preset) View.GONE else View.VISIBLE
        updateTabUi()
    }

    private fun updateTabUi() {
        val activeColor = Color.parseColor("#FFFFFFFF")
        val inactiveColor = Color.parseColor("#FF6B3F1F")
        presetTabBtn?.setTextColor(if (presetTabActive) activeColor else inactiveColor)
        customTabBtn?.setTextColor(if (!presetTabActive) activeColor else inactiveColor)
    }

    private fun applyPreset(index: Int) {
        if (index !in PRESETS.indices) return
        presetIndex = index
        lyricColor = PRESETS[index][0]
        translationColor = PRESETS[index][1]
        lyricOriginal?.setTextColor(rgba2argb(lyricColor))
        lyricTranslation?.setTextColor(rgba2argb(translationColor))
        val args = Arguments.createMap().apply {
            putString("action", "presetChanged")
            putInt("presetIndex", index)
            putString("color", lyricColor)
            putString("translationColor", translationColor)
        }
        runCatching { reactContext.emitDeviceEvent(EVENT, args) }
    }

    private fun changeFontSize(delta: Float) {
        val next = (lyricFontSize + delta).coerceIn(11f, 30f)
        lyricFontSize = next
        lyricOriginal?.setTextSize(TypedValue.COMPLEX_UNIT_SP, next + 3f)
        lyricTranslation?.setTextSize(TypedValue.COMPLEX_UNIT_SP, next)
        updateSizeLabel()
        emit("fontSizeChanged", lyricFontSize.toDouble())
    }

    private fun toggleDualLine() {
        dualLine = !dualLine
        updateDualLine()
        emit("dualLineChanged", dualLine)
    }

    private fun updateDualLine() {
        dualLineBtn?.text = textDual
        dualLineBtn?.alpha = if (dualLine) 1f else 0.5f
        lyricTranslation?.visibility =
            if (dualLine && hasTranslation && translationText.isNotBlank()) View.VISIBLE else View.GONE
    }

    private fun updateOpacityLabel() {
        opacityLabel?.text = "$textOpacity ${Math.round(cardOpacity * 100)}%"
    }

    private fun updateSizeLabel() {
        sizeLabel?.text = "${lyricFontSize.toInt()}"
    }

    // ---------- 触摸与展开 ----------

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
            if (!btn.view.isShown) continue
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

    /**
     * 点击歌词区域：
     * - 锁定态：点一下歌词就浮现「🔓 点此解锁」按钮（5 秒后自动消失），
     *   不展开控制栏、不弹 Toast，看小说等场景误触也不会被弹窗打扰。
     * - 未锁定：点击收起态歌词展开控制栏。
     */
    private fun onLyricAreaTap() {
        if (locked) {
            showUnlockBar()
            return
        }
        if (!expanded) {
            expanded = true
            applyExpandedState()
        }
        resetAutoHide()
    }

    /** 短暂显示解锁条，5 秒后自动隐藏 */
    private fun showUnlockBar() {
        mainHandler.removeCallbacks(hideUnlockRunnable)
        unlockBar?.visibility = View.VISIBLE
        mainHandler.postDelayed(hideUnlockRunnable, AUTO_HIDE_MS)
    }

    private val hideUnlockRunnable = Runnable {
        try {
            unlockBar?.visibility = View.GONE
        } catch (t: Throwable) {
            Log.e(TAG, "hide unlock bar failed", t)
        }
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
            "unlock" -> {
                // 解锁并展开控制栏，回传锁定状态写回配置
                locked = false
                updateLockIcon()
                unlockBar?.visibility = View.GONE
                mainHandler.removeCallbacks(hideUnlockRunnable)
                expanded = true
                applyExpandedState()
                val args = Arguments.createMap().apply {
                    putString("action", "lockChanged")
                    putBoolean("locked", false)
                }
                runCatching { reactContext.emitDeviceEvent(EVENT, args) }
            }
            "settings" -> {
                settingsOpen = !settingsOpen
                settingsPanel?.visibility = if (settingsOpen) View.VISIBLE else View.GONE
                resetAutoHide()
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

    private fun emit(action: String, value: Any) {
        runCatching {
            val args = Arguments.createMap().apply { putString("action", action) }
            when (value) {
                is Boolean -> args.putBoolean("value", value)
                is Double -> args.putDouble("value", value)
                is Int -> args.putInt("value", value)
                is String -> args.putString("value", value)
            }
            reactContext.emitDeviceEvent(EVENT, args)
        }.onFailure { Log.w(TAG, "emit failed", it) }
    }

    private fun resetAutoHide() {
        mainHandler.removeCallbacks(autoHideRunnable)
        if (expanded && !locked) {
            mainHandler.postDelayed(autoHideRunnable, AUTO_HIDE_MS)
        }
    }

    private fun applyExpandedState() {
        val chromeVisibility = if (expanded) View.VISIBLE else View.GONE
        topRow?.visibility = chromeVisibility
        controlRow?.visibility = chromeVisibility
        if (!expanded) {
            settingsOpen = false
            settingsPanel?.visibility = View.GONE
        }
        applyCardBackground()
    }

    private fun updateLockIcon() {
        buttons.firstOrNull { it.action == "lock" }?.view?.text = if (locked) "🔒" else "🔓"
    }

    private fun updatePlayIcon() {
        buttons.firstOrNull { it.action == "playPause" }?.view?.text = if (isPlaying) "⏸" else "▶"
    }

    // ================= 对外 API（供 LyricUtilModule 调用）=================

    fun showLyricWindow(initText: String?, options: Map<String, Any>) {
        postSafe {
            if (!Settings.canDrawOverlays(reactContext)) {
                Log.w(TAG, "no overlay permission, skip showing lyric card")
                return@postSafe
            }
            (options["lyricColor"] as? String)?.let { lyricColor = it }
            (options["translationColor"] as? String)?.let { translationColor = it }
            (options["fontSize"] as? Number)?.let { lyricFontSize = it.toFloat().coerceIn(11f, 30f) }
            (options["opacity"] as? Number)?.let { cardOpacity = it.toFloat().coerceIn(0.15f, 1f) }
            (options["presetIndex"] as? Number)?.let { presetIndex = it.toInt().coerceIn(0, PRESETS.lastIndex) }
            (options["dualLine"] as? Boolean)?.let { dualLine = it }
            // i18n 文案
            (options["tPreset"] as? String)?.let { textPreset = it }
            (options["tCustom"] as? String)?.let { textCustom = it }
            (options["tOpacity"] as? String)?.let { textOpacity = it }
            (options["tDual"] as? String)?.let { textDual = it }
            (options["tOriginalColor"] as? String)?.let { textOriginalColor = it }
            (options["tTranslationColor"] as? String)?.let { textTranslationColor = it }

            if (!added) {
                val metrics = DisplayMetrics()
                try {
                    @Suppress("DEPRECATION")
                    windowManager.defaultDisplay.getMetrics(metrics)
                    windowWidth = metrics.widthPixels
                    windowHeight = metrics.heightPixels
                } catch (e: Exception) {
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
                    width = dp(280f)
                    height = WindowManager.LayoutParams.WRAP_CONTENT
                    gravity = Gravity.TOP or Gravity.START
                    flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                        WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                    format = PixelFormat.TRANSLUCENT
                }

                // 默认位置：底部往上三分之一
                val topPct = (options["topPercent"] as? Number)?.toDouble() ?: 0.66
                val leftPct = (options["leftPercent"] as? Number)?.toDouble() ?: 0.5
                val lp = layoutParams ?: return@postSafe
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
                    resetViews()
                    return@postSafe
                }
                added = true
                expanded = true
                applyExpandedState()
                resetAutoHide()
            } else {
                initText?.let { setLyricText(it, translationText, hasTranslation) }
            }
        }
    }

    private fun resetViews() {
        root = null
        topRow = null
        unlockBar = null
        controlRow = null
        settingsPanel = null
        lyricOriginal = null
        lyricTranslation = null
        buttons.clear()
        layoutParams = null
        added = false
    }

    fun hideLyricWindow() {
        postSafe {
            mainHandler.removeCallbacks(autoHideRunnable)
            mainHandler.removeCallbacks(hideUnlockRunnable)
            if (added) {
                runCatching { windowManager.removeView(root) }
            }
            resetViews()
        }
    }

    /** 设置双行歌词：原文 / 译文 / 该歌曲是否有译文 */
    fun setLyricText(original: String, translation: String, hasTrans: Boolean) {
        postSafe {
            originalText = original
            translationText = translation
            hasTranslation = hasTrans
            lyricOriginal?.text = original.ifBlank { "FreeTune" }
            lyricTranslation?.text = translation
            updateDualLine()
        }
    }

    /** 兼容旧调用 */
    fun setText(text: String) {
        setLyricText(text, translationText, hasTranslation)
    }

    fun setAlign(gravity: Int) {
        postSafe {
            lyricOriginal?.gravity = gravity or Gravity.CENTER_VERTICAL
            lyricTranslation?.gravity = gravity or Gravity.CENTER_VERTICAL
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

    fun setWidth(pct: Double) {
        postSafe {
            val lp = layoutParams ?: return@postSafe
            lp.width = (pct.coerceIn(0.3, 1.0) * windowWidth).toInt().coerceAtMost(dp(400f))
            runCatching { windowManager.updateViewLayout(root, lp) }
        }
    }

    fun setColors(textColor: String?, backgroundColor: String?) {
        postSafe {
            textColor?.let {
                lyricColor = it
                lyricOriginal?.setTextColor(rgba2argb(it))
            }
            applyCardBackground()
        }
    }

    fun setFontSize(fontSize: Float) {
        postSafe {
            if (!fontSize.isNaN() && !fontSize.isInfinite() && fontSize > 0f) {
                lyricFontSize = fontSize.coerceIn(11f, 30f)
                lyricOriginal?.setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize + 3f)
                lyricTranslation?.setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize)
                updateSizeLabel()
            }
        }
    }

    /** 桌面歌词样式（对象式，字段可选） */
    fun setDesktopStyle(color: String?, translationColor: String?, fontSize: Float?, opacity: Float?) {
        postSafe {
            color?.let {
                lyricColor = it
                lyricOriginal?.setTextColor(rgba2argb(it))
            }
            translationColor?.let {
                this.translationColor = it
                lyricTranslation?.setTextColor(rgba2argb(it))
            }
            fontSize?.let {
                if (!it.isNaN() && !it.isInfinite() && it > 0f) {
                    lyricFontSize = it.coerceIn(11f, 30f)
                    lyricOriginal?.setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize + 3f)
                    lyricTranslation?.setTextSize(TypedValue.COMPLEX_UNIT_SP, lyricFontSize)
                    updateSizeLabel()
                }
            }
            opacity?.let { if (!it.isNaN() && !it.isInfinite()) cardOpacity = it.coerceIn(0.15f, 1f) }
            applyCardBackground()
            updateOpacityLabel()
        }
    }

    /** 双行显示开关（来自 JS 的翻译开关） */
    fun setDualLine(enabled: Boolean) {
        postSafe {
            dualLine = enabled
            updateDualLine()
        }
    }

    fun setPlaying(playing: Boolean) {
        postSafe {
            isPlaying = playing
            updatePlayIcon()
        }
    }

    fun setFavorite(favorite: Boolean) {
        // 参考图控制栏不含收藏，保留接口兼容（no-op）
    }

    fun setLocked(lock: Boolean) {
        postSafe {
            locked = lock
            updateLockIcon()
            if (lock) {
                mainHandler.removeCallbacks(hideUnlockRunnable)
                unlockBar?.visibility = View.GONE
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
