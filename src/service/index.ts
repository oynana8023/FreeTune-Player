import Config from "@/core/appConfig";
import RNTrackPlayer, { Event, State } from "react-native-track-player";
import TrackPlayer from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import PersistStatus from "@/utils/persistStatus";
import PlayStats from "@/core/playStats";

let resumeState: State | null;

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
        const nextPlaying = evt.state === State.Playing;
        if (nextPlaying && !playing) {
            playing = true;
            lastPlayingAt = Date.now();
        } else if (!nextPlaying && playing) {
            settleListenTime();
            playing = false;
            lastPlayingAt = 0;
        }
    });
    RNTrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
    RNTrackPlayer.addEventListener(Event.RemotePause, () =>
        TrackPlayer.pause(),
    );
    RNTrackPlayer.addEventListener(Event.RemotePrevious, () =>
        TrackPlayer.skipToPrevious(),
    );
    RNTrackPlayer.addEventListener(Event.RemoteNext, () =>
        TrackPlayer.skipToNext(),
    );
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
};
