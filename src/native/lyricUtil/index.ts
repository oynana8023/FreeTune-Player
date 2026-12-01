import Config from "@/core/appConfig";
import Toast from "@/utils/toast";
import { NativeModule, NativeModules } from "react-native";
import { errorLog } from "@/utils/log.ts";

export enum NativeTextAlignment {
    // 左对齐
    LEFT = 3,
    // 右对齐
    RIGHT = 5,
    // 居中
    CENTER = 17,
}

// 状态栏歌词的工具
interface ILyricUtil extends NativeModule {
    /** 显示状态栏歌词 */
    showStatusBarLyric: (
        initLyric?: string,
        config?: Record<string, any>,
    ) => Promise<void>;
    /** 隐藏状态栏歌词 */
    hideStatusBarLyric: () => Promise<void>;
    /** 设置歌词文本 */
    setStatusBarLyricText: (lyric: string) => Promise<void>;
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
    /** 检查权限 */
    checkSystemAlertPermission: () => Promise<boolean>;
    /** 请求悬浮窗 */
    requestSystemAlertPermission: () => Promise<boolean>;
}

/**
 * 优雅降级：状态栏歌词是 Android 专属能力（悬浮窗），iOS 工程未注册该原生模块。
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
    setStatusBarLyricTop: noopAsync,
    setStatusBarLyricLeft: noopAsync,
    setStatusBarLyricWidth: noopAsync,
    setStatusBarLyricFontSize: noopAsync,
    setStatusBarLyricAlign: noopAsync,
    setStatusBarColors: noopAsync,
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
        errorLog("状态栏歌词开启失败", e);
        Toast.warn("状态栏歌词开启失败，请到手机系统设置打开悬浮窗权限");
        Config.setConfig("lyric.showStatusBarLyric", false);
    }
};

LyricUtil.showStatusBarLyric = showStatusBarLyric;

export default LyricUtil;
