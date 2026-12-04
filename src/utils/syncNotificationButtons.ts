import { NativeModules } from "react-native";
import RNTrackPlayer, {
    AppKilledPlaybackBehavior,
    Capability,
} from "react-native-track-player";
import Config from "@/core/appConfig";
import MusicSheet from "@/core/musicSheet";
import TrackPlayer from "@/core/trackPlayer";
import { ImgAsset } from "@/constants/assetsConst";

/**
 * 同步通知栏自定义按钮图标（状态反馈）：
 *  - 爱心：未收藏=空心，已收藏=实心
 *  - 歌词：关闭=暗淡细线，开启=高亮+圆点
 *
 * 【根治跳动 · 对标网易云】
 * react-native-track-player 的 updateOptions 每次都会走底层 createNotification
 * 销毁重建整张通知，这是通知卡片“跳一下”的根源。
 * FreeTune 定制了 RNTP 原生层：新增 TrackPlayerModule.updateNotificationIcons()，
 * 底层只调 setRewindIcon/setForwardIcon + invalidate() 局部刷新，不重建通知。
 * 因此这里：
 *   - 首次（native 尚未初始化按钮）走一次完整 updateOptions 建立通知；
 *   - 之后状态变化只调原生轻量方法，完全不跳。
 *
 * 借用 JumpBackward/JumpForward 两个 capability 承载这两个自定义按钮，
 * 点击只发出 remote-jump-* 事件（底层不实际快进），由 service 接管业务逻辑。
 */
const CAPABILITIES = [
    Capability.Play,
    Capability.Pause,
    Capability.SkipToNext,
    Capability.SkipToPrevious,
    Capability.JumpBackward,
    Capability.JumpForward,
];

// 原生轻量更新方法（FreeTune 定制的 RNTP）。老版本/不可用则为 null，回退到 updateOptions。
const UpdateNotificationIconsNative =
    NativeModules?.TrackPlayerModule?.updateNotificationIcons as
        | ((isFavorite: boolean, lyricOn: boolean) => Promise<void>)
        | undefined;

let syncing = false;
/** 是否已经用完整 updateOptions 建立过通知按钮（首帧需要一次） */
let baseInitialized = false;
/** 上次已应用的按钮状态，避免无变化时的无谓调用 */
let lastAppliedKey: string | null = null;

/** 读取当前收藏 / 歌词状态 */
function readState(): { isFavorite: boolean; lyricOn: boolean } {
    let isFavorite = false;
    try {
        const current = TrackPlayer.currentMusic;
        if (current?.id) {
            isFavorite = MusicSheet.getSortedMusicListBySheetId(
                MusicSheet.defaultSheet.id,
            ).has(current);
        }
    } catch (e) {
        /* 收藏状态读取失败时按未收藏处理 */
    }
    let lyricOn = false;
    try {
        lyricOn = !!Config.getConfig("lyric.showStatusBarLyric");
    } catch (e) {
        /* 配置读取失败时按关闭处理 */
    }
    return { isFavorite, lyricOn };
}

/** 首次完整建立通知按钮（只在 App 生命周期内做一次） */
async function initBaseNotification(isFavorite: boolean, lyricOn: boolean) {
    await RNTrackPlayer.updateOptions({
        icon: ImgAsset.logoTransparent,
        progressUpdateEventInterval: 1,
        rewindIcon: isFavorite ? ImgAsset.notifHeartFilled : ImgAsset.notifHeart,
        forwardIcon: lyricOn ? ImgAsset.notifLyricOn : ImgAsset.notifLyric,
        android: {
            alwaysPauseOnInterruption: true,
            appKilledPlaybackBehavior:
                AppKilledPlaybackBehavior.ContinuePlayback,
        },
        capabilities: CAPABILITIES,
        compactCapabilities: [
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
            Capability.SkipToPrevious,
        ],
        // 大视图顺序固定：上一首 / 播放暂停 / 下一首 / 爱心 / 歌词
        notificationCapabilities: [
            Capability.SkipToPrevious,
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
            Capability.JumpBackward,
            Capability.JumpForward,
        ],
    });
    baseInitialized = true;
}

export default async function syncNotificationButtons(): Promise<void> {
    if (syncing) return;
    syncing = true;
    try {
        const { isFavorite, lyricOn } = readState();
        const key = `${isFavorite ? 1 : 0}_${lyricOn ? 1 : 0}`;
        if (key === lastAppliedKey && baseInitialized) return;

        if (!baseInitialized) {
            // 首帧：完整建立通知（这一步在 bootstrap 阶段完成，用户通常看不到）
            await initBaseNotification(isFavorite, lyricOn);
        } else if (UpdateNotificationIconsNative) {
            // 常规状态变化：原生轻量换标，不重建、不跳
            try {
                await UpdateNotificationIconsNative(isFavorite, lyricOn);
            } catch (e) {
                // 原生方法异常时回退到完整更新（可能跳一次，但保证状态正确）
                await initBaseNotification(isFavorite, lyricOn);
            }
        } else {
            // 旧原生没有新方法：回退到 updateOptions（会跳，但状态正确）
            await initBaseNotification(isFavorite, lyricOn);
        }
        lastAppliedKey = key;
    } finally {
        syncing = false;
    }
}
