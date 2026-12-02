import Config from "@/core/appConfig";
import Toast from "@/utils/toast";
import { DeviceEventEmitter, NativeModule, NativeModules } from "react-native";
import { errorLog } from "@/utils/log.ts";

export enum NativeTextAlignment {
    // 左对齐
    LEFT = 3,
    // 右对齐
    RIGHT = 5,
    // 居中
    CENTER = 17,
}

/**
 * 桌面歌词控制动作（原生卡片 → JS）
 *
 * 原生通过 emitDeviceEvent("DesktopLyricControl", { action }) 发出，
 * JS 侧用 DeviceEventEmitter 订阅（见 subscribeDesktopLyric）。
 */
export type DesktopLyricAction =
    | "favorite" // 收藏/取消收藏当前歌曲
    | "prev" // 上一首
    | "playPause" // 播放/暂停
    | "next" // 下一首
    | "settings" // 打开歌词样式设置面板（保留，供旧调用）
    | "lockChanged" // 锁定状态变化（带 locked 字段）
    | "close" // 关闭桌面歌词
    | "customColor" // 卡片内自定义色（带 value: "original" | "translation"）
    | "fontSizeChanged" // 卡片内字号变化（带 value）
    | "opacityChanged" // 卡片内透明度变化（带 value）
    | "widthChanged" // 卡片内歌词宽度变化（带 value: 0.45~1）
    | "dualLineChanged" // 卡片内单排/双排切换（带 value: boolean）
    | "presetChanged" // 卡片内预设配色变化（带 presetIndex/color/translationColor）
    | "positionChanged"; // 拖动结束（带 leftPercent/topPercent）

/** 原生控制事件携带的额外数据 */
export interface IDesktopLyricPayload {
    action: DesktopLyricAction;
    locked?: boolean;
    value?: boolean | number | string;
    presetIndex?: number;
    color?: string;
    translationColor?: string;
    /** positionChanged：拖动结束后的窗口位置（占屏比例 0~1） */
    leftPercent?: number;
    topPercent?: number;
}

const DESKTOP_LYRIC_EVENT = "DesktopLyricControl";

export interface IDesktopLyricStyle {
    /** 原文歌词颜色，#RRGGBB 或 #RRGGBBAA */
    color?: string;
    /** 译文歌词颜色 */
    translationColor?: string;
    /** 歌词字号（sp） */
    fontSize?: number;
    /** 卡片透明度 0.15 ~ 1 */
    opacity?: number;
}

// 桌面歌词（状态栏歌词）工具
interface ILyricUtil extends NativeModule {
    /** 显示桌面歌词卡片 */
    showStatusBarLyric: (
        initLyric?: string,
        config?: Record<string, any>,
    ) => Promise<void>;
    /** 隐藏桌面歌词 */
    hideStatusBarLyric: () => Promise<void>;
    /** 设置歌词文本 */
    setStatusBarLyricText: (lyric: string) => Promise<void>;
    /** 设置桌面歌词（原文 / 译文 / 是否有译文 / 下一句） */
    setDesktopLyric: (payload: {
        original: string;
        translation: string;
        hasTranslation: boolean;
        /** 下一句歌词：「双排」且该歌无译文时作为第二行 */
        next?: string;
    }) => Promise<void>;
    /** 设置单排/双排（true=同时显示两行歌词） */
    setShowTranslation: (enabled: boolean) => Promise<void>;
    /** 设置距离顶部的距离 */
    setStatusBarLyricTop: (percent: number) => Promise<void>;
    /** 设置距离左部的距离 */
    setStatusBarLyricLeft: (percent: number) => Promise<void>;
    /** 设置宽度 */
    setStatusBarLyricWidth: (percent: number) => Promise<void>;
    /** 设置字体 */
    setStatusBarLyricFontSize: (fontSize: number) => Promise<void>;
    /** 设置对齐 */
    setStatusBarLyricAlign: (alignment: NativeTextAlignment) => Promise<void>;
    /** 设置颜色 */
    setStatusBarColors: (
        textColor: string | null,
        backgroundColor: string | null,
    ) => Promise<void>;
    /** 设置桌面歌词样式（颜色/字号/透明度），用对象传参避免 null 拆箱崩溃 */
    setDesktopStyle: (style: IDesktopLyricStyle) => Promise<void>;
    /** 同步播放态（更新播放/暂停图标） */
    setDesktopPlaying: (playing: boolean) => Promise<void>;
    /** 同步收藏态（更新收藏图标） */
    setDesktopFavorite: (favorite: boolean) => Promise<void>;
    /** 设置锁定态 */
    setDesktopLocked: (locked: boolean) => Promise<void>;
    /** 主动展开卡片 */
    expandDesktopLyric: () => Promise<void>;
    /** 检查权限 */
    checkSystemAlertPermission: () => Promise<boolean>;
    /** 请求悬浮窗 */
    requestSystemAlertPermission: () => Promise<boolean>;
}

/**
 * 优雅降级：桌面歌词是 Android 专属能力（悬浮窗），iOS 工程未注册该原生模块。
 * 模块在启动阶段就会被同步加载，若直接解引用 undefined 会导致 iOS 启动崩溃。
 * 这里在原生模块缺失时提供一个全 no-op 的实现，所有调用方无需平台判断即可安全调用。
 */
const NativeLyricUtil = NativeModules.LyricUtil as ILyricUtil | undefined;

const noopAsync = async () => undefined;
const noopAsyncBoolean = async () => false;

const fallbackLyricUtil: ILyricUtil = {
    showStatusBarLyric: noopAsync,
    hideStatusBarLyric: noopAsync,
    setStatusBarLyricText: noopAsync,
    setDesktopLyric: noopAsync,
    setShowTranslation: noopAsync,
    setStatusBarLyricTop: noopAsync,
    setStatusBarLyricLeft: noopAsync,
    setStatusBarLyricWidth: noopAsync,
    setStatusBarLyricFontSize: noopAsync,
    setStatusBarLyricAlign: noopAsync,
    setStatusBarColors: noopAsync,
    setDesktopStyle: noopAsync,
    setDesktopPlaying: noopAsync,
    setDesktopFavorite: noopAsync,
    setDesktopLocked: noopAsync,
    expandDesktopLyric: noopAsync,
    checkSystemAlertPermission: noopAsyncBoolean,
    requestSystemAlertPermission: noopAsyncBoolean,
    addListener: noopAsync,
    removeListeners: noopAsync,
};

const LyricUtil: ILyricUtil = NativeLyricUtil ?? fallbackLyricUtil;

const originalShowStatusBarLyric = LyricUtil.showStatusBarLyric;

const showStatusBarLyric: ILyricUtil["showStatusBarLyric"] = async (
    initLyric,
    config,
) => {
    try {
        await originalShowStatusBarLyric(initLyric, config);
    } catch (e) {
        errorLog("桌面歌词开启失败", e);
        Toast.warn("桌面歌词开启失败，请到手机系统设置打开悬浮窗权限");
        Config.setConfig("lyric.showStatusBarLyric", false);
    }
};

LyricUtil.showStatusBarLyric = showStatusBarLyric;

/**
 * 订阅原生桌面歌词卡片的控制动作。
 * @returns 取消订阅函数
 */
export function subscribeDesktopLyric(
    handler: (payload: IDesktopLyricPayload) => void,
): () => void {
    const subscription = DeviceEventEmitter.addListener(
        DESKTOP_LYRIC_EVENT,
        handler,
    );
    return () => subscription.remove();
}

export default LyricUtil;
