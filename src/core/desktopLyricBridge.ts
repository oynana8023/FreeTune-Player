import { IAppConfig } from "@/types/core/config";
import { ITrackPlayer } from "@/types/core/trackPlayer";
import { IInjectable } from "@/types/infra";

import { showPanel } from "@/components/panels/usePanel";
import { TrackPlayerEvents } from "@/core.defination/trackPlayer";
import MusicSheet from "@/core/musicSheet";
import {
    DesktopLyricAction,
    default as LyricUtil,
    subscribeDesktopLyric,
} from "@/native/lyricUtil";
import { musicIsPaused } from "@/utils/trackUtils";
import Toast from "@/utils/toast";
import { errorLog } from "@/utils/log";
import RNTrackPlayer, { Event, State } from "react-native-track-player";

/**
 * 桌面歌词桥接层
 * =================================
 * 负责两件事，把「RN 业务服务」与「原生悬浮卡片」解耦：
 *
 * 1. 下行（JS → 原生）：把播放态、收藏态、样式、锁定状态同步给原生卡片，
 *    让卡片上的播放/暂停、收藏图标始终反映真实状态，样式改动立即生效。
 *
 * 2. 上行（原生 → JS）：订阅原生卡片的控制动作（播放/切歌/收藏/设置/锁定），
 *    转成对 TrackPlayer / MusicSheet / 面板 的调用。
 *
 * 通过依赖注入拿到 trackPlayer 与 appConfig，保持与项目其它 core 服务一致的风格。
 */
class DesktopLyricBridge implements IInjectable {
    private trackPlayer!: ITrackPlayer;
    private appConfig!: IAppConfig;
    private unsub?: () => void;
    private unsubEvent?: { remove(): void };

    injectDependencies(
        trackPlayerService: ITrackPlayer,
        appConfigService: IAppConfig,
    ) {
        this.trackPlayer = trackPlayerService;
        this.appConfig = appConfigService;
    }

    setup() {
        // ---- 上行：原生卡片控制动作 ----
        this.unsub = subscribeDesktopLyric(payload => {
            this.onAction(payload.action, payload.locked);
        });

        // 播放态变化时同步播放/暂停图标
        this.unsubEvent = RNTrackPlayer.addEventListener(
            Event.PlaybackState,
            ({ state }: { state: State }) => {
                LyricUtil.setDesktopPlaying(!musicIsPaused(state));
            },
        );

        // 切歌时同步收藏图标
        this.trackPlayer.on(TrackPlayerEvents.CurrentMusicChanged, () => {
            this.syncFavorite();
        });

        // 首帧同步一次样式 / 锁定 / 播放 / 收藏
        this.syncAll();
    }

    /** 把全部状态同步到原生卡片。开启桌面歌词后也应调用一次。 */
    syncAll() {
        // 启动早期各服务可能尚未就绪，任何一步失败都不能中断 bootstrap
        try {
            this.syncStyle();
            this.syncLocked();
            this.syncFavorite();
            RNTrackPlayer.getPlaybackState()
                .then(({ state }) => LyricUtil.setDesktopPlaying(!musicIsPaused(state)))
                .catch(() => undefined);
        } catch (e) {
            errorLog("桌面歌词状态同步失败", e);
        }
    }

    /**
     * 开启桌面歌词：检查权限 → 创建卡片 → 写配置 → 同步全部状态。
     * @returns true=成功开启；false=无权限（调用方负责提示并去申请）
     */
    async enable(): Promise<boolean> {
        const hasPermission = await LyricUtil.checkSystemAlertPermission();
        if (!hasPermission) {
            return false;
        }
        const config = {
            topPercent: this.appConfig.getConfig("lyric.topPercent"),
            leftPercent: this.appConfig.getConfig("lyric.leftPercent"),
            align: this.appConfig.getConfig("lyric.align"),
            color: this.appConfig.getConfig("lyric.desktopColor") ?? this.appConfig.getConfig("lyric.color"),
            backgroundColor: this.appConfig.getConfig("lyric.backgroundColor"),
            widthPercent: this.appConfig.getConfig("lyric.widthPercent"),
            fontSize: this.appConfig.getConfig("lyric.desktopFontSize") ?? this.appConfig.getConfig("lyric.fontSize") ?? 16,
            opacity: this.appConfig.getConfig("lyric.desktopOpacity") ?? 0.84,
        };
        await LyricUtil.showStatusBarLyric("FreeTune", config);
        this.appConfig.setConfig("lyric.showStatusBarLyric", true);
        // 卡片是异步创建的，延迟一帧再同步状态，确保 setXxx 命中已存在的卡片
        setTimeout(() => this.syncAll(), 120);
        return true;
    }

    /** 关闭桌面歌词 */
    disable() {
        LyricUtil.hideStatusBarLyric();
        this.appConfig.setConfig("lyric.showStatusBarLyric", false);
    }

    /** 配置里的样式变更后调用，立即下发到原生卡片（设置面板外部也会用） */
    syncStyle() {
        // 启动时本方法无条件执行；用对象传参 + 默认值兜底，
        // 避免未配置的新 key (undefined) 变成 null 传给 native 数值参数导致崩溃。
        LyricUtil.setDesktopStyle({
            color: this.appConfig.getConfig("lyric.desktopColor") ?? undefined,
            fontSize: this.appConfig.getConfig("lyric.desktopFontSize") ?? 16,
            opacity: this.appConfig.getConfig("lyric.desktopOpacity") ?? 0.84,
        });
    }

    syncLocked() {
        LyricUtil.setDesktopLocked(
            this.appConfig.getConfig("lyric.desktopLocked") ?? false,
        );
    }

    private syncFavorite() {
        try {
            const musicItem = this.trackPlayer.currentMusic;
            if (!musicItem) {
                LyricUtil.setDesktopFavorite(false);
                return;
            }
            const favoriteSheet = MusicSheet.getSortedMusicListBySheetId(
                MusicSheet.defaultSheet.id,
            );
            LyricUtil.setDesktopFavorite(favoriteSheet ? favoriteSheet.has(musicItem) : false);
        } catch (e) {
            errorLog("桌面歌词收藏态同步失败", e);
            LyricUtil.setDesktopFavorite(false);
        }
    }

    private async onAction(action: DesktopLyricAction, locked?: boolean) {
        try {
            switch (action) {
            case "playPause": {
                const { state } = await RNTrackPlayer.getPlaybackState();
                if (musicIsPaused(state)) {
                    await RNTrackPlayer.play();
                } else {
                    await RNTrackPlayer.pause();
                }
                break;
            }
            case "next":
                await this.trackPlayer.skipToNext();
                break;
            case "prev":
                await this.trackPlayer.skipToPrevious();
                break;
            case "favorite": {
                const musicItem = this.trackPlayer.currentMusic;
                if (!musicItem) {
                    Toast.warn("当前没有正在播放的歌曲");
                    break;
                }
                const favoriteList = MusicSheet.getSortedMusicListBySheetId(
                    MusicSheet.defaultSheet.id,
                );
                if (favoriteList.has(musicItem)) {
                    await MusicSheet.removeMusic(
                        MusicSheet.defaultSheet.id,
                        musicItem,
                    );
                    LyricUtil.setDesktopFavorite(false);
                } else {
                    await MusicSheet.addMusic(
                        MusicSheet.defaultSheet.id,
                        musicItem,
                    );
                    LyricUtil.setDesktopFavorite(true);
                }
                break;
            }
            case "settings":
                showPanel("DesktopLyricStyle");
                break;
            case "lockChanged":
                this.appConfig.setConfig("lyric.desktopLocked", !!locked);
                break;
            case "lockedTap":
                Toast.warn("歌词已锁定，请先点击卡片右上角解锁");
                break;
            }
        } catch (e) {
            errorLog("桌面歌词控制失败", e);
        }
    }

    teardown() {
        this.unsub?.();
        this.unsubEvent?.remove();
    }
}

const desktopLyricBridge = new DesktopLyricBridge();
export default desktopLyricBridge;
