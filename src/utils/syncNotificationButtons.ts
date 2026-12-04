import RNTrackPlayer, {
    AppKilledPlaybackBehavior,
    Capability,
} from "react-native-track-player";
import Config from "@/core/appConfig";
import MusicSheet from "@/core/musicSheet";
import TrackPlayer from "@/core/trackPlayer";
import { ImgAsset } from "@/constants/assetsConst";
import { obs } from "@/core/observability";

/**
 * 同步通知栏自定义按钮图标（状态反馈）：
 *  - 爱心：未收藏=空心，已收藏=实心
 *  - 歌词：关闭=暗淡细线，开启=高亮+圆点
 *
 * 【v1.0.3.9 根治反馈失效 + 布局跳动】
 * 之前用「原生 setRewindIcon + invalidate 轻量换标」方案，实测从未生效：
 * 反编译 kotlinaudio v2.1.0 确认——
 *   - NotificationManager.setRewindIcon/setForwardIcon 只是给字段赋值，不触发任何刷新；
 *   - invalidate() 只调 PlayerNotificationManager.invalidate() 刷 metadata/queue，
 *     而 action 图标是在 createNotification() 时写进 Builder 后就固定的，不会重读字段。
 * 所以点击收藏后爱心一直是空心的，歌词按钮同理 —— 用户完全拿不到状态反馈。
 *
 * 正确做法：状态变化时走完整 updateOptions（内部 createNotification 重建），
 * 用新的图标重新构建通知。为避免重建带来的「跳一下 / 布局错乱」，关键在于：
 *  1) capability 去重：kotlinaudio 会把 PLAY 与 PAUSE 都映射成同一个 PLAY_PAUSE
 *     按钮，旧配置同时放了两者 → 通知栏出现两个播放键，切歌时状态变化让按钮
 *     数量/位置抖动。现在只保留一个 PLAY（自适应 play/pause 图标），按钮数量固定。
 *  2) 顺序固定 + lastAppliedKey：只有收藏/歌词状态真的变化时才重建，切歌若收藏
 *     状态未变则完全跳过，杜绝频繁重建造成的视觉跳动。
 *
 * 借用 JumpBackward/JumpForward 两个 capability 承载这两个自定义按钮，
 * 点击只发出 remote-jump-* 事件（底层不实际快进），由 service 接管业务逻辑。
 */
// 能力声明（媒体会话可响应的 remote 能力）：Play + Pause 都声明，
// 保证系统媒体会话/耳机按键的播放、暂停两个事件都能正常触发。
const CAPABILITIES = [
    Capability.Play,
    Capability.Pause,
    Capability.SkipToNext,
    Capability.SkipToPrevious,
    Capability.JumpBackward,
    Capability.JumpForward,
];
// 通知展开态按钮布局顺序固定：上一首 / 播放暂停(自适应) / 下一首 / 爱心 / 歌词。
// kotlinaudio 把 PLAY 与 PAUSE 都渲染成同一个自适应 PLAY_PAUSE 按钮，
// 这里只放一个 PLAY，保证每次重建时按钮数量与顺序完全一致，不随状态抖动。
const NOTIFICATION_CAPABILITIES = [
    Capability.SkipToPrevious,
    Capability.Play,
    Capability.SkipToNext,
    Capability.JumpBackward,
    Capability.JumpForward,
];
// 折叠态（compact）只放核心 3 键，避免系统按 ROM 规则截断导致按钮错位。
const COMPACT_CAPABILITIES = [
    Capability.SkipToPrevious,
    Capability.Play,
    Capability.SkipToNext,
];

let syncing = false;
/**
 * 【v1.0.3.10 加固】并发合并标记：正在同步时又来新请求，不丢弃而是打标记，
 * 当前这轮结束后用「最新状态」再合并执行一次。
 * 修复旧版 syncing 锁「正在同步就直接 return」导致快速连点收藏/歌词时
 * 最后一次状态被吞、图标反馈与实际不一致的问题。
 */
let pendingSync = false;
/** 上次已应用的按钮状态，避免无变化时的重建（重建=通知重建，能不重建就不重建） */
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

/**
 * 用当前状态重建通知按钮。
 * 走完整 updateOptions —— 这是 kotlinaudio v2.1.0 唯一会真正把新图标写进
 * 通知 action 的路径。capability/顺序全部固定，所以重建后布局完全一致，
 * 用户只会看到爱心由空心变实心，不会有按钮错位/跳动感。
 */
async function applyNotificationState(
    isFavorite: boolean,
    lyricOn: boolean,
) {
    // P4 可观测：记录每次真实重建（重建=整张通知重绘）。线上可据此统计
    // 重建频率，验证"坏链根治后通知不再抖动"——从 131 次趋近于 0。
    obs.info("notification", "通知按钮状态重建", {
        isFavorite,
        lyricOn,
        playerState: TrackPlayer.currentMusic ? "hasTrack" : "idle",
    });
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
        compactCapabilities: COMPACT_CAPABILITIES,
        notificationCapabilities: NOTIFICATION_CAPABILITIES,
    });
}

export default async function syncNotificationButtons(
    force = false,
): Promise<void> {
    // 正在同步时不丢弃请求：打标记，当前轮结束后用最新状态合并执行。
    // 这样快速连点收藏/歌词不会吞掉最后一次状态，图标反馈始终准确。
    if (syncing) {
        pendingSync = true;
        return;
    }
    syncing = true;
    try {
        do {
            pendingSync = false;
            const { isFavorite, lyricOn } = readState();
            const key = `${isFavorite ? 1 : 0}_${lyricOn ? 1 : 0}`;
            if (force || key !== lastAppliedKey) {
                await applyNotificationState(isFavorite, lyricOn);
                lastAppliedKey = key;
            }
            // 期间又有新请求：循环再执行一次（读的是最新状态），
            // 但最多两轮之间的多次变化会被合并，不会重建 N 次。
        } while (pendingSync);
    } finally {
        syncing = false;
    }
}
