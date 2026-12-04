#!/usr/bin/env node
/**
 * FreeTune RNTP 通知栏轻量换标补丁（幂等）
 *
 * 背景：react-native-track-player v4 的 updateOptions 每次都会 createNotification
 * 销毁重建整张通知，收藏/歌词换标时通知会“跳一下”。
 * 本补丁给 RNTP 增加原生方法 updateNotificationIcons()，
 * 只 setRewindIcon/setForwardIcon + invalidate 局部刷新，不重建通知（对标网易云）。
 *
 * 由 package.json 的 prepare 钩子自动调用，重装依赖后也会重新打补丁。
 * 幂等：已打过则跳过。
 */
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const SERVICE = path.join(
    ROOT,
    "node_modules/react-native-track-player/android/src/main/java/com/doublesymmetry/trackplayer/service/MusicService.kt",
);
const MODULE = path.join(
    ROOT,
    "node_modules/react-native-track-player/android/src/main/java/com/doublesymmetry/trackplayer/module/MusicModule.kt",
);
const MARK = "[FreeTune 定制]";

function patchService() {
    if (!fs.existsSync(SERVICE)) return console.log("[rntp-patch] MusicService 不存在，跳过");
    let src = fs.readFileSync(SERVICE, "utf8");
    if (src.includes(MARK)) return; // 幂等
    const anchor = `    @MainThread
    fun clearNotificationMetadata() {
        player.notificationManager.hideNotification()
    }
`;
    if (!src.includes(anchor)) {
        return console.warn("[rntp-patch] MusicService 锚点未找到，跳过（RNTP 版本可能已变）");
    }
    const addition = `    @MainThread
    fun clearNotificationMetadata() {
        player.notificationManager.hideNotification()
    }

    /**
     * ${MARK} 轻量更新通知栏两个自定义按钮图标（爱心 / 歌词），
     * 只改图标并 invalidate 局部刷新，不调用 createNotification，
     * 因此不会销毁重建通知卡片 —— 从根本上消除换标时的“跳一下”。
     */
    @MainThread
    fun updateNotificationActionIcons(rewindIconRes: Int, forwardIconRes: Int) {
        if (!::player.isInitialized) return
        try {
            // setRewindIcon/setForwardIcon 是 Kotlin 属性，必须用属性赋值语法
            player.notificationManager.rewindIcon = rewindIconRes
            player.notificationManager.forwardIcon = forwardIconRes
            player.notificationManager.invalidate()
        } catch (t: Throwable) {
            Timber.e(t, "updateNotificationActionIcons failed")
        }
    }
`;
    src = src.replace(anchor, addition);
    fs.writeFileSync(SERVICE, src, "utf8");
    console.log("[rntp-patch] MusicService.kt 已打补丁");
}

function patchModule() {
    if (!fs.existsSync(MODULE)) return console.log("[rntp-patch] MusicModule 不存在，跳过");
    let src = fs.readFileSync(MODULE, "utf8");
    if (src.includes(MARK)) return; // 幂等
    const anchor = `    @ReactMethod
    fun updateOptions(data: ReadableMap?, callback: Promise) = scope.launch {
        if (verifyServiceBoundOrReject(callback)) return@launch

        val options = Arguments.toBundle(data)

        options?.let {
            musicService.updateOptions(it)
        }

        callback.resolve(null)
    }
`;
    if (!src.includes(anchor)) {
        return console.warn("[rntp-patch] MusicModule 锚点未找到，跳过（RNTP 版本可能已变）");
    }
    const addition = anchor + `
    /**
     * ${MARK} 轻量更新通知栏自定义按钮图标（爱心 / 歌词）。
     * 不重建通知，只换图标 + invalidate 局部刷新，消除换标跳动。
     */
    @ReactMethod
    fun updateNotificationIcons(isFavorite: Boolean, lyricOn: Boolean, callback: Promise) {
        scope.launch {
            try {
                if (!isServiceBound || !::musicService.isInitialized) {
                    callback.resolve(null)
                    return@launch
                }
                // library 模块编译期看不到宿主 app 的 R 类，用运行时按资源名查找
                fun drawableId(name: String): Int =
                    context.resources.getIdentifier(name, "drawable", context.packageName)
                val rewindIcon = drawableId(
                    if (isFavorite) "notif_heart_filled" else "notif_heart"
                )
                val forwardIcon = drawableId(
                    if (lyricOn) "notif_lyric_on" else "notif_lyric"
                )
                if (rewindIcon == 0 || forwardIcon == 0) {
                    callback.resolve(null)
                    return@launch
                }
                musicService.updateNotificationActionIcons(rewindIcon, forwardIcon)
                callback.resolve(null)
            } catch (t: Throwable) {
                Timber.e(t, "updateNotificationIcons failed")
                callback.resolve(null)
            }
        }
    }
`;
    src = src.replace(anchor, addition);
    fs.writeFileSync(MODULE, src, "utf8");
    console.log("[rntp-patch] MusicModule.kt 已打补丁");
}

try {
    patchService();
    patchModule();
} catch (e) {
    // 补丁失败不应阻断安装
    console.warn("[rntp-patch] 补丁执行异常（已忽略）:", e && e.message);
}
