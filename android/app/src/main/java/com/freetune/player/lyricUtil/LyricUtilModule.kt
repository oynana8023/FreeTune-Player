package com.freetune.player.lyricUtil

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.annotation.RequiresApi
import com.facebook.react.bridge.*
import java.util.*

class LyricUtilModule(private val reactContext: ReactApplicationContext): ReactContextBaseJavaModule(reactContext) {
    override fun getName() = "LyricUtil"
    private var lyricView: LyricView? = null

    @ReactMethod
    fun checkSystemAlertPermission(promise: Promise) {
        try {
            promise.resolve(Settings.canDrawOverlays(reactContext))
        } catch (e: Exception) {
            promise.reject("Error", e.message)
        }
    }

    @ReactMethod
    fun requestSystemAlertPermission(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).apply {
                data = Uri.parse("package:" + reactContext.packageName)
            }
            currentActivity?.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Error", e.message)
        }
    }

    @ReactMethod
    fun showStatusBarLyric(initLyric: String?, options: ReadableMap?, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                // 构造 View 的异常不能被外层 try 捕获（异步 lambda），就地保护
                if (lyricView == null) {
                    val created = runCatching { LyricView(reactContext) }
                    if (created.isFailure) {
                        Log.w("LyricUtilModule", "create LyricView failed", created.exceptionOrNull())
                        promise.reject("Exception", created.exceptionOrNull()?.message)
                        return@runOnUiThread
                    }
                    lyricView = created.getOrNull()
                }

                val mapOptions = mutableMapOf<String, Any>().apply {
                    if (options == null) {
                        return@apply
                    }
                    // 每个字段都做 hasKey + isNull 双重检查：
                    // JS 侧 Config 里未写入的新 key 会以 undefined/null 传过来，
                    // 直接 getDouble 会在 native 线程拆箱 null 导致进程崩溃。
                    if (options.hasKey("topPercent") && !options.isNull("topPercent")) {
                        put("topPercent", options.getDouble("topPercent"))
                    }
                    if (options.hasKey("leftPercent") && !options.isNull("leftPercent")) {
                        put("leftPercent", options.getDouble("leftPercent"))
                    }
                    if (options.hasKey("align") && !options.isNull("align")) {
                        put("align", options.getInt("align"))
                    }
                    if (options.hasKey("color") && !options.isNull("color")) {
                        options.getString("color")?.let { put("color", it) }
                    }
                    if (options.hasKey("backgroundColor") && !options.isNull("backgroundColor")) {
                        options.getString("backgroundColor")?.let { put("backgroundColor", it) }
                    }
                    if (options.hasKey("widthPercent") && !options.isNull("widthPercent")) {
                        put("widthPercent", options.getDouble("widthPercent"))
                    }
                    if (options.hasKey("fontSize") && !options.isNull("fontSize")) {
                        put("fontSize", options.getDouble("fontSize"))
                    }
                    if (options.hasKey("opacity") && !options.isNull("opacity")) {
                        put("opacity", options.getDouble("opacity"))
                    }
                }

                try {
                    lyricView?.showLyricWindow(initLyric, mapOptions)
                    promise.resolve(true)
                } catch (e: Exception) {
                    promise.reject("Exception", e.message)
                }
            }
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun hideStatusBarLyric(promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.hideLyricWindow()
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun setStatusBarLyricText(lyric: String, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.setText(lyric)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun setStatusBarLyricAlign(alignment: Int, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.setAlign(alignment)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun setStatusBarLyricTop(pct: Double, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.setTopPercent(pct)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun setStatusBarLyricLeft(pct: Double, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.setLeftPercent(pct)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun setStatusBarLyricWidth(pct: Double, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.setWidth(pct)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun setStatusBarLyricFontSize(fontSize: Float, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.setFontSize(fontSize)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    @ReactMethod
    fun setStatusBarColors(textColor: String?, backgroundColor: String?, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                lyricView?.setColors(textColor, backgroundColor)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    /**
     * 设置桌面歌词样式：歌词颜色 / 字号 / 卡片透明度。
     *
     * 用单个 ReadableMap 传参，而不是多个 primitive/Double 位置参数：
     * React Native 在解析 primitive 数值参数时会把 JS 的 null/undefined 拆箱成 double，
     * 一旦某字段未配置（新装/老版本升级）就会抛 NativeArgumentsParseException
     * 并在 native 模块线程崩溃（process crash，JS 无法捕获）。
     * 用 Map + hasKey/isNull 双重判断可彻底免疫此类问题，缺省字段表示"不变"。
     */
    @ReactMethod
    fun setDesktopStyle(style: ReadableMap?, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread {
                val safeStyle = style ?: Arguments.createMap()
                val color = if (safeStyle.hasKey("color") && !safeStyle.isNull("color")) {
                    safeStyle.getString("color")
                } else null
                val fontSize = if (safeStyle.hasKey("fontSize") && !safeStyle.isNull("fontSize")) {
                    safeStyle.getDouble("fontSize").toFloat()
                } else null
                val opacity = if (safeStyle.hasKey("opacity") && !safeStyle.isNull("opacity")) {
                    safeStyle.getDouble("opacity").toFloat()
                } else null
                lyricView?.setDesktopStyle(color, fontSize, opacity)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    /** 同步播放态，用于更新卡片上的 播放/暂停 图标 */
    @ReactMethod
    fun setDesktopPlaying(playing: Boolean, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread { lyricView?.setPlaying(playing) }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    /** 同步收藏态，用于更新卡片上的 收藏/未收藏 图标 */
    @ReactMethod
    fun setDesktopFavorite(favorite: Boolean, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread { lyricView?.setFavorite(favorite) }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    /** 设置锁定态；锁定后卡片收起且点歌词不再展开，必须先解锁 */
    @ReactMethod
    fun setDesktopLocked(locked: Boolean, promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread { lyricView?.setLocked(locked) }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

    /** 展开卡片（供 JS 主动唤起，例如点击设置项后） */
    @ReactMethod
    fun expandDesktopLyric(promise: Promise) {
        try {
            UiThreadUtil.runOnUiThread { lyricView?.expand() }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("Exception", e.message)
        }
    }

}
