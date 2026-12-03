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
 * 原理：react-native-track-player 的 updateOptions 每次调用都会重建通知栏
 * （MusicService.kt: createNotification），因此运行时切换图标是可行的。
 * 在切歌、收藏变化、歌词开关变化时调用本函数即可刷新通知栏状态。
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

let syncing = false;

export default async function syncNotificationButtons(): Promise<void> {
    // 防止并发重建通知造成抖动
    if (syncing) {
        return;
    }
    syncing = true;
    try {
        // 当前歌曲是否已收藏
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
        // 悬浮歌词是否开启
        let lyricOn = false;
        try {
            lyricOn = !!Config.getConfig("lyric.showStatusBarLyric");
        } catch (e) {
            /* 配置读取失败时按关闭处理 */
        }

        await RNTrackPlayer.updateOptions({
            icon: ImgAsset.logoTransparent,
            progressUpdateEventInterval: 1,
            // 爱心=JumpBackward(rewindIcon)，歌词=JumpForward(forwardIcon)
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
            // 大视图顺序：爱心 / 上一首 / 播放暂停 / 下一首 / 歌词
            notificationCapabilities: [
                Capability.JumpBackward,
                Capability.SkipToPrevious,
                Capability.Play,
                Capability.Pause,
                Capability.SkipToNext,
                Capability.JumpForward,
                Capability.SeekTo,
            ],
        });
    } finally {
        syncing = false;
    }
}
