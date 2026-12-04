/**
 * 音源防腐层（v1.0.4.0 / P2）
 *
 * 职责：把「外部不可控音源」与「播放器核心」隔离。所有音源返回值在进入
 * 播放器前，都必须经过这里的合法性判定。音源脚本是用户任意导入的，
 * 可能返回 http(s) 直链、本地文件，也可能返回 musicfree:// 占位协议
 * （无版权/VIP/付费）、空壳对象、过期 403 链接——防腐层负责在第一道关卡
 * 判定"这条源能不能进播放器"，并记录每次拦截的证据。
 *
 * 这一层与具体音源无关，是"适配任意导入音源"的结构性保证。
 */
import { obs } from "@/core/observability";
// IPlugin 是全局命名空间（src/types/plugin.d.ts），无需 import


/** App 内部占位源：起播占位 + 队尾哨兵，非坏链 */
const INTERNAL_PLACEHOLDERS = [
    "musicfree://proposed-audio",
    "musicfree://fake-audio",
];

/**
 * 判断一个音源 URL 是否可被 ExoPlayer 真正加载。
 * 放行：http/https、file/content 本地文件、App 内部占位源。
 * 拦截：其余一切（尤其是音源返回的 musicfree:// 占位协议）。
 */
export function isPlayableUrl(url: unknown): boolean {
    if (typeof url !== "string") return false;
    const u = url.trim();
    if (!u) return false;
    if (/^https?:\/\//i.test(u)) return true;
    if (/^file:\/\//i.test(u) || /^content:\/\//i.test(u)) return true;
    if (INTERNAL_PLACEHOLDERS.indexOf(u) >= 0) return true;
    return false;
}

/** 内部占位源判定（通知栏/看门狗需要区分"占位"与"真实坏链"时使用） */
export function isInternalPlaceholder(url: unknown): boolean {
    return typeof url === "string" && INTERNAL_PLACEHOLDERS.indexOf(url.trim()) >= 0;
}

/**
 * 防腐层核心：校验音源结果，非法则记录并返回 null。
 * 调用方拿到 null 即按"这一档无源"降级/换源，绝不带坏链往下走。
 */
export function sanitizeSource(
    source: IPlugin.IMediaSourceResult | null | undefined,
    ctx?: { title?: string; quality?: string; from?: string },
): IPlugin.IMediaSourceResult | null {
    if (!source) return null;
    if (isPlayableUrl(source.url)) return source;
    // 拦截即记录证据——这是问题定位的关键，线上每次坏链都有据可查
    obs.error("source", "防腐层拦截非法音源", {
        url: source.url,
        title: ctx?.title,
        quality: ctx?.quality,
        from: ctx?.from,
    });
    return null;
}
