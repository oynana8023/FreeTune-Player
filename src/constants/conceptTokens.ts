import Theme from "@/core/theme";

/**
 * 概念版设计系统（FreeTune Community）
 *
 * 原型：酷狗音乐概念版。视觉基调 = 冷调浅蓝渐变 + 大留白 + 圆角卡片 + 轻阴影，
 * 与上游 MusicFree 的「主色铺满 + 直角列表」是两套语言，因此单独沉淀一套 token，
 * 而不是在旧主题上打补丁。
 *
 * 说明：
 * - 这里只放「颜色」，不放 rpx 尺寸。rpx 是动态值，模块级常量会在折叠/旋转后过期，
 *   尺寸一律在组件内实时调用 rpx()。
 * - 所有页面统一从这里取色，后续换肤/暗色只需改这一处。
 */

export interface IConceptPalette {
    /** 页面顶部渐变（上→中→下） */
    gradient: [string, string, string];
    /** 纯色卡片 */
    surface: string;
    /** 玻璃卡片（半透明白） */
    surfaceGlass: string;
    /** 次级底色（列表 hover / 占位） */
    surfaceMuted: string;
    /** 主文字 */
    text: string;
    /** 次级文字 */
    textSecondary: string;
    /** 三级文字（计数、时间） */
    textTertiary: string;
    /** 强调色（选中态、关键数字） */
    accent: string;
    /** 强调色浅底 */
    accentSoft: string;
    /** 强调色上的文字 */
    onAccent: string;
    /** 分割线 */
    divider: string;
    /** 卡片阴影色 */
    shadow: string;
    /** 圆形图标按钮底色 */
    iconButtonBg: string;
    /** 底部 Tab 底色 */
    tabBarBg: string;
    /** 渐变按钮（主 CTA） */
    accentGradient: [string, string];
}

/** 亮色：概念版主基调 */
export const conceptLight: IConceptPalette = {
    gradient: ["#D8EEFA", "#EDF7FD", "#FFFFFF"],
    surface: "#FFFFFF",
    surfaceGlass: "rgba(255,255,255,0.72)",
    surfaceMuted: "#F2F7FA",
    text: "#16181B",
    textSecondary: "#8B939B",
    textTertiary: "#B7BEC5",
    accent: "#19B4E8",
    accentSoft: "#DFF4FD",
    onAccent: "#FFFFFF",
    divider: "rgba(22,24,27,0.06)",
    shadow: "rgba(24,120,160,0.10)",
    iconButtonBg: "rgba(255,255,255,0.78)",
    tabBarBg: "rgba(255,255,255,0.9)",
    accentGradient: ["#5FD3F3", "#19B4E8"],
};

/** 暗色：保留同一套语义，避免夜间刺眼 */
export const conceptDark: IConceptPalette = {
    gradient: ["#12212B", "#16262F", "#1B1D1F"],
    surface: "#22262A",
    surfaceGlass: "rgba(255,255,255,0.06)",
    surfaceMuted: "#2A2F34",
    text: "#F4F7F9",
    textSecondary: "#A6AEB5",
    textTertiary: "#767E85",
    accent: "#3FC6F0",
    accentSoft: "rgba(63,198,240,0.16)",
    onAccent: "#06232C",
    divider: "rgba(255,255,255,0.08)",
    shadow: "rgba(0,0,0,0.4)",
    iconButtonBg: "rgba(255,255,255,0.08)",
    tabBarBg: "rgba(28,32,36,0.94)",
    accentGradient: ["#49C9EE", "#1E9BC8"],
};

/** 取当前主题对应的色板（跟随 App 亮/暗与自定义主题的 dark 判定） */
export function useConceptPalette(): IConceptPalette {
    const theme = Theme.useTheme();
    return theme.dark ? conceptDark : conceptLight;
}
