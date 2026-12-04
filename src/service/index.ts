import Config from "@/core/appConfig";
import RNTrackPlayer, { Event, State } from "react-native-track-player";
import TrackPlayer from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import PersistStatus from "@/utils/persistStatus";
import PlayStats from "@/core/playStats";
import MusicSheet from "@/core/musicSheet";
import desktopLyricBridge from "@/core/desktopLyricBridge";
import syncNotificationButtons from "@/utils/syncNotificationButtons";
import playerFSM, { PlayState } from "@/core/playerStateMachine";
import { obs } from "@/core/observability";

let resumeState: State | null;

/**
 * 后台切歌看门狗（兜底，对应官方 MusicFree 的"加载超时自愈"思路）：
 * 后台时切歌链若因 JS 引擎冻结卡在占位音频（proposed/fake），会表现为永久暂停。
 * 预加载已解决绝大多数场景；这里再兜一层：进入 Buffering/Stopped 且非用户主动
 * 暂停时，用后台定时器延时复查，若仍未起播则重试一次当前歌。
 * 严格限制：每次切歌最多自愈一次、用户主动暂停不触发、只在非 Playing 时动作。
 */
const STALL_CHECK_MS = 6000;
/** 看门狗代数：每次 arm/clear 递增，回调里比对，作废已被取代的旧定时器 */
let stallGen = 0;
let stallRetriedFor = "";
let userPaused = false;

/**
 * 通知栏/锁屏切歌串行队列。
 * 快速连点「下一首」时，若每个事件都直接调 skipToNext，多次 play() 会并发交错：
 * 前一个刚 setQueue 占位源、音源解析却因 isCurrentMusic 守卫提前返回，队列就停在
 * 占位源上静默暂停。这里把切歌请求串行执行，保证每次切歌都完整走到真实源替换，
 * 从根本上消除快速连点产生的竞态。play() 内部已 catch 所有异常，队列不会卡死。
 */
let skipChain: Promise<void> = Promise.resolve();
function enqueueSkip(task: () => Promise<void>): void {
    skipChain = skipChain.then(task, task).catch(() => {});
}
/** 用户从系统控件主动切歌 = 想听声，重置暂停标记，让看门狗能正常兜底 */
function onUserSkip(): void {
    userPaused = false;
    stallRetriedFor = "";
}

function clearStallTimer() {
    // 递增代数即让所有待触发的旧定时器作废（后台定时器无法用 clearTimeout 取消）
    stallGen++;
}

function armStallWatchdog() {
    clearStallTimer();
    const gen = stallGen;
    // 用后台定时器（默认走 react-native-background-timer），熄屏后仍会触发
    require("@/utils/delay").default(STALL_CHECK_MS, true).then(async () => {
        if (gen !== stallGen) {
            return; // 已被新的状态变化取代
        }
        try {
            const state = (await RNTrackPlayer.getPlaybackState()).state;
            if (state === State.Playing || userPaused) {
                return;
            }
            const track = await RNTrackPlayer.getActiveTrack();
            const url = track?.url;
            // 只在卡在占位音频（真实源未替换）时自愈；真实源卡住交给 PlaybackError
            const isPlaceholder =
                typeof url === "string" &&
                (url.indexOf("musicfree://proposed-audio") >= 0 ||
                    url.indexOf("musicfree://fake-audio") >= 0);
            if (!isPlaceholder) {
                return;
            }
            const token = `${track?.title ?? ""}_${url}`;
            if (stallRetriedFor === token) {
                return;
            }
            stallRetriedFor = token;
            // P0：记录卡住自愈事件——线上可统计"占位源卡死"发生频率，
            // 这是判断坏链撕裂状态机 / 快切竞态的直接证据。
            obs.warn("watchdog", "占位源卡死，看门狗自愈重解析当前歌", {
                title: track?.title,
                url,
            });
            // 重试当前歌（重新走解析 + setTrackSource + play），不切下一首，杜绝连锁切歌
            await TrackPlayer.play(TrackPlayer.currentMusic, true);
        } catch (e) {
            // 自愈失败保持静默
        }
    });
}

/**
 * 收听时长采集（放在播放服务里，跟随播放状态，而不是页面里的定时器）。
 *
 * 旧实现用 usePlayTimeTracker 在 React 根组件里 setInterval：
 * 锁屏/后台后 JS 定时器被系统冻结，单次 tick 超过 30 分钟就被整段丢弃，
 * 用户听了几小时只记几十分钟。播放服务在后台仍会收到
 * PlaybackState / PlaybackProgressUpdated 事件，因此把计时搬到这里：
 * - 只在 State.Playing 时按真实时钟累计
 * - 每秒的进度事件顺带结算，保证数据及时落盘
 * - 暂停/缓冲/结束立即结算，不会把暂停时间算进去
 * - 超过 6 小时的单次跨度视为休眠/时钟跳变，直接丢弃
 */
const MAX_SETTLE_MS = 6 * 60 * 60 * 1000;
let playing = false;
let lastPlayingAt = 0;

function settleListenTime() {
    if (!playing || !lastPlayingAt) {
        return;
    }
    const now = Date.now();
    const delta = now - lastPlayingAt;
    lastPlayingAt = now;
    if (delta > 0 && delta < MAX_SETTLE_MS) {
        PlayStats.addListenTime(delta, TrackPlayer.currentMusic);
    }
}

module.exports = async function () {
    RNTrackPlayer.addEventListener(Event.PlaybackState, evt => {
        // P1 影子状态机：把 RNTP 的底层状态镜像到单一事实来源，
        // 全程写入 observability，方便回放「加载→暂停」抖动的真实轨迹。
        // 这里只做镜像，不改变任何原有控制逻辑。
        const fsmState =
            evt.state === State.Playing
                ? PlayState.PLAYING
                : evt.state === State.Buffering
                    ? PlayState.BUFFERING
                    : evt.state === State.Paused
                        ? PlayState.PAUSED
                        : evt.state === State.Stopped
                            ? PlayState.IDLE
                            : null;
        if (fsmState) {
            playerFSM.mirror(fsmState, `RNTP:${String(evt.state)}`);
        }

        const nextPlaying = evt.state === State.Playing;
        if (nextPlaying && !playing) {
            playing = true;
            lastPlayingAt = Date.now();
            // 真正进入播放：解除自愈标记并撤销看门狗
            clearStallTimer();
            stallRetriedFor = "";
        } else if (!nextPlaying && playing) {
            settleListenTime();
            playing = false;
            lastPlayingAt = 0;
        }
        // 在 Buffering / Stopped（占位音频加载中或加载失败）布防：这是后台切歌
        // 卡住的两种形态。回调里会二次确认「仍是占位源 + 非用户暂停」才自愈，
        // 因此这里放宽布防不会误恢复用户主动暂停（userPaused 已在 Pause 事件置位）。
        if (
            (evt.state === State.Buffering || evt.state === State.Stopped) &&
            !userPaused
        ) {
            armStallWatchdog();
        } else if (evt.state === State.Playing || userPaused) {
            clearStallTimer();
        }
    });
    // 切到真实歌曲时刷新通知栏爱心状态（不同歌收藏状态不同）
    RNTrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, async evt => {
        const url = evt.track?.url;
        if (typeof url === "string" && url.indexOf("musicfree://") >= 0) {
            return; // 占位/假音频，忽略
        }
        try {
            await syncNotificationButtons();
        } catch (e) { /* 静默 */ }
    });

    RNTrackPlayer.addEventListener(Event.RemotePlay, () => {
        userPaused = false;
        stallRetriedFor = "";
        TrackPlayer.play();
    });
    RNTrackPlayer.addEventListener(Event.RemotePause, () => {
        userPaused = true;
        clearStallTimer();
        TrackPlayer.pause();
    });
    RNTrackPlayer.addEventListener(Event.RemotePrevious, () => {
        onUserSkip();
        enqueueSkip(() => TrackPlayer.skipToPrevious());
    });
    RNTrackPlayer.addEventListener(Event.RemoteNext, () => {
        onUserSkip();
        enqueueSkip(() => TrackPlayer.skipToNext());
    });
    RNTrackPlayer.addEventListener(
        Event.RemoteDuck,
        async ({ paused, permanent }) => {
            if (Config.getConfig("basic.notInterrupt")) {
                return;
            }
            if (permanent) {
                return TrackPlayer.pause();
            }
            const tempRemoteDuckConf = Config.getConfig(
                "basic.tempRemoteDuck",
            );
            if (tempRemoteDuckConf === "lowerVolume") {
                if (paused) {
                    const tempRemoteDuckVolume = Config.getConfig(
                        "basic.tempRemoteDuckVolume",
                    ) ?? 0.5;
                    return RNTrackPlayer.setVolume(1 - tempRemoteDuckVolume);
                } else {
                    return RNTrackPlayer.setVolume(1);
                }
            } else {
                if (paused) {
                    resumeState =
                        (await RNTrackPlayer.getPlaybackState()).state ??
                        State.Paused;
                    return TrackPlayer.pause();
                } else {
                    if (resumeState && !musicIsPaused(resumeState)) {
                        resumeState = null;
                        return TrackPlayer.play();
                    }
                    resumeState = null;
                }
            }
        },
    );


    RNTrackPlayer.addEventListener(Event.PlaybackProgressUpdated, evt => {
        PersistStatus.set("music.progress", evt.position);
        // 每秒结算一次，既保证时长准确，也让 4s 防抖刷盘持续生效
        settleListenTime();
    });

    RNTrackPlayer.addEventListener(Event.RemoteStop, async () => {
        settleListenTime();
        playing = false;
        lastPlayingAt = 0;
        PlayStats.flush();
        RNTrackPlayer.stop();
    });

    RNTrackPlayer.addEventListener(Event.RemoteSeek, async evt => {
        TrackPlayer.seekTo(evt.position);
    });

    // 通知栏「喜欢」按钮（借 JumpBackward 承载）：切换当前歌曲的收藏状态
    RNTrackPlayer.addEventListener(Event.RemoteJumpBackward, async () => {
        try {
            const musicItem = TrackPlayer.currentMusic;
            if (!musicItem?.id) {
                return;
            }
            const favoriteId = MusicSheet.defaultSheet.id;
            const favoriteList = MusicSheet.getSortedMusicListBySheetId(favoriteId);
            if (favoriteList.has(musicItem)) {
                await MusicSheet.removeMusic(favoriteId, musicItem);
            } else {
                await MusicSheet.addMusic(favoriteId, musicItem);
            }
            // 刷新通知栏爱心图标（空心/实心），给用户即时状态反馈
            await syncNotificationButtons();
        } catch (e) {
            // 通知栏喜欢操作失败保持静默，不影响播放
        }
    });

    // 通知栏「悬浮歌词」按钮（借 JumpForward 承载）：开/关状态栏歌词
    RNTrackPlayer.addEventListener(Event.RemoteJumpForward, async () => {
        try {
            const enabled = Config.getConfig("lyric.showStatusBarLyric");
            if (enabled) {
                desktopLyricBridge.disable();
            } else {
                await desktopLyricBridge.enable();
            }
            // 刷新通知栏歌词图标（开/关两种样式），给用户即时状态反馈
            await syncNotificationButtons();
        } catch (e) {
            // 无悬浮窗权限时 enable 会返回 false，保持静默
        }
    });
};
