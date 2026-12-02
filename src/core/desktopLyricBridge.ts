import { IAppConfig } from "@/types/core/config";
import { ITrackPlayer } from "@/types/core/trackPlayer";
import { IInjectable } from "@/types/infra";

import { showPanel } from "@/components/panels/usePanel";
import { TrackPlayerEvents } from "@/core.defination/trackPlayer";
import MusicSheet from "@/core/musicSheet";
import {
    IDesktopLyricPayload,
    default as LyricUtil,
    subscribeDesktopLyric,
} from "@/native/lyricUtil";
import { musicIsPaused } from "@/utils/trackUtils";
import Toast from "@/utils/toast";
import { errorLog } from "@/utils/log";
import i18n from "@/core/i18n";
import RNTrackPlayer, { Event, State } from "react-native-track-player";

/** 暖阳预设配色的默认原文/译文色（与原生 PRESETS[0] 一致） */
const DEFAULT_LYRIC_COLOR = "#F0A26E";
const DEFAULT_TRANSLATION_COLOR = "#FFF3E6";
/** 歌词窗口默认占屏宽比例：原来的固定 280dp 太窄，长句会被挤成多排 */
const DEFAULT_WIDTH_PERCENT = 0.9;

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
            this.onAction(payload);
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
            this.syncDualLine();
            RNTrackPlayer.getPlaybackState()
                .then(({ state }) => LyricUtil.setDesktopPlaying(!musicIsPaused(state)))
                .catch(() => undefined);
        } catch (e) {
            errorLog("桌面歌词状态同步失败", e);
        }
    }

    /** 构建创建卡片时的 options（含暖阳样式 + 卡片内设置区文案） */
    private buildShowConfig() {
        return {
            topPercent: this.appConfig.getConfig("lyric.topPercent"),
            leftPercent: this.appConfig.getConfig("lyric.leftPercent"),
            align: this.appConfig.getConfig("lyric.align"),
            color: this.appConfig.getConfig("lyric.desktopColor") ?? this.appConfig.getConfig("lyric.color"),
            backgroundColor: this.appConfig.getConfig("lyric.backgroundColor"),
            widthPercent: this.appConfig.getConfig("lyric.desktopWidth") ?? DEFAULT_WIDTH_PERCENT,
            fontSize: this.appConfig.getConfig("lyric.desktopFontSize") ?? this.appConfig.getConfig("lyric.fontSize") ?? 16,
            opacity: this.appConfig.getConfig("lyric.desktopOpacity") ?? 0.84,
            lyricColor: this.appConfig.getConfig("lyric.desktopColor") ?? DEFAULT_LYRIC_COLOR,
            translationColor: this.appConfig.getConfig("lyric.desktopTranslationColor") ?? DEFAULT_TRANSLATION_COLOR,
            presetIndex: this.appConfig.getConfig("lyric.desktopPresetIndex") ?? 0,
            dualLine: !!this.appConfig.getConfig("lyric.desktopDualLine"),
            // 卡片内设置区文案（i18n）
            tPreset: i18n.t("panel.desktopLyricStyle.preset"),
            tCustom: i18n.t("panel.desktopLyricStyle.custom"),
            tOpacity: i18n.t("panel.desktopLyricStyle.opacity"),
            tWidth: i18n.t("panel.desktopLyricStyle.width"),
            tDual: i18n.t("panel.desktopLyricStyle.dual"),
            tSingle: i18n.t("panel.desktopLyricStyle.single"),
            tUnlock: i18n.t("panel.desktopLyricStyle.tapToUnlock"),
            tOriginalColor: i18n.t("panel.desktopLyricStyle.originalColor"),
            tTranslationColor: i18n.t("panel.desktopLyricStyle.translationColor"),
        };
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
        await LyricUtil.showStatusBarLyric("Free Tune·听见好时光", this.buildShowConfig());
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
            color: this.appConfig.getConfig("lyric.desktopColor") ?? DEFAULT_LYRIC_COLOR,
            translationColor: this.appConfig.getConfig("lyric.desktopTranslationColor") ?? DEFAULT_TRANSLATION_COLOR,
            fontSize: this.appConfig.getConfig("lyric.desktopFontSize") ?? 16,
            opacity: this.appConfig.getConfig("lyric.desktopOpacity") ?? 0.84,
        });
        LyricUtil.setStatusBarLyricWidth(
            this.appConfig.getConfig("lyric.desktopWidth") ?? DEFAULT_WIDTH_PERCENT,
        );
    }

    /** 同步单排/双排开关到卡片（双排=同时显示两行歌词） */
    syncDualLine() {
        LyricUtil.setShowTranslation(
            !!this.appConfig.getConfig("lyric.desktopDualLine"),
        );
    }

    syncLocked() {
        LyricUtil.setDesktopLocked(
            this.appConfig.getConfig("lyric.desktopLocked") ?? false,
        );
    }

    /** 设置锁定态（设置页开关 / 外部调用），写配置并下发原生 */
    setLocked(locked: boolean) {
        this.appConfig.setConfig("lyric.desktopLocked", !!locked);
        LyricUtil.setDesktopLocked(!!locked);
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

    private async onAction(payload: IDesktopLyricPayload) {
        const { action, value } = payload;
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
            case "close":
                this.disable();
                break;
            case "settings":
                showPanel("DesktopLyricStyle");
                break;
            case "customColor": {
                const target = value === "translation" ? "translation" : "original";
                const current = target === "translation"
                    ? (this.appConfig.getConfig("lyric.desktopTranslationColor") ?? DEFAULT_TRANSLATION_COLOR)
                    : (this.appConfig.getConfig("lyric.desktopColor") ?? DEFAULT_LYRIC_COLOR);
                showPanel("ColorPicker", {
                    defaultColor: current,
                    closePanelWhenSelected: false,
                    onSelected: (selected: any) => {
                        try {
                            const hex = typeof selected?.hex === "function"
                                ? selected.hex().toString()
                                : String(selected);
                            if (target === "translation") {
                                this.appConfig.setConfig("lyric.desktopTranslationColor", hex);
                            } else {
                                this.appConfig.setConfig("lyric.desktopColor", hex);
                                this.appConfig.setConfig("lyric.desktopPresetIndex", -1);
                            }
                            this.syncStyle();
                        } catch (e) {
                            errorLog("桌面歌词自定义色失败", e);
                        }
                    },
                });
                break;
            }
            case "fontSizeChanged":
                if (typeof value === "number") {
                    this.appConfig.setConfig("lyric.desktopFontSize", value);
                }
                break;
            case "opacityChanged":
                if (typeof value === "number") {
                    this.appConfig.setConfig("lyric.desktopOpacity", value);
                }
                break;
            case "widthChanged":
                if (typeof value === "number") {
                    this.appConfig.setConfig("lyric.desktopWidth", value);
                }
                break;
            case "dualLineChanged":
                this.appConfig.setConfig("lyric.desktopDualLine", !!value);
                break;
            case "presetChanged":
                if (typeof payload.presetIndex === "number") {
                    this.appConfig.setConfig("lyric.desktopPresetIndex", payload.presetIndex);
                }
                if (payload.color) {
                    this.appConfig.setConfig("lyric.desktopColor", payload.color);
                }
                if (payload.translationColor) {
                    this.appConfig.setConfig("lyric.desktopTranslationColor", payload.translationColor);
                }
                break;
            case "lockChanged":
                this.appConfig.setConfig("lyric.desktopLocked", !!payload.locked);
                break;
            // lockedTap 已移除：锁定态误触完全静默，不再弹任何提示，
            // 避免看小说等场景下误触导致反复弹窗。解锁改为在悬浮窗上长按。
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
