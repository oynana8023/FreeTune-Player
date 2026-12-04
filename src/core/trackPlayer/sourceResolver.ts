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

/* -------------------------------------------------------------------------- */
/*                        图片 URI 防腐（封面脏数据崩溃根治）                      */
/* -------------------------------------------------------------------------- */

/**
 * 图片 uri 白名单：只放行 App 能安全交给原生 <Image> 的字符串协议。
 *
 * 背景：音源脚本是用户任意导入的，封面字段（artwork/coverImg/头像）可能返回
 * 数字、布尔、对象，甚至 null。RN 原生 RCTImageView.setSource 在 UI 线程对 uri
 * 强制 getString()，一旦是数字就抛 UnexpectedNativeTypeException 直接闪退——
 * 这类 native 崩溃 JS 的 ErrorBoundary 抓不住，唯一根治办法就是不让非字符串
 * uri 进入原生层。
 *
 * 放行：http/https、file/content、data:image（base64 内联图）。
 * 拦截：数字/对象/布尔/空串/未知协议 —— 一律返回 undefined（等价于"无封面"）。
 */
export function sanitizeImageUri(value: unknown): string | undefined {
    if (typeof value !== "string") {
        // 只有"确实有脏值"才记证据；undefined/null 是正常无封面，不刷屏
        if (value !== undefined && value !== null) {
            obs.warn("image", "防腐层拦截非字符串封面", {
                type: typeof value,
                sample: String(value).slice(0, 40),
            });
        }
        return undefined;
    }
    const u = value.trim();
    if (!u) return undefined;
    if (/^https?:\/\//i.test(u)) return u;
    if (/^file:\/\//i.test(u) || /^content:\/\//i.test(u)) return u;
    if (/^data:image\//i.test(u)) return u;
    // 非法协议（如 musicfree:// 或自定义占位）也拦截
    obs.warn("image", "防腐层拦截非法封面协议", {
        sample: u.slice(0, 60),
    });
    return undefined;
}

/**
 * 数据层封面归一化：在媒体项进入状态/列表前，把 artwork / coverImg 洗成合法字符串。
 * 脏值统一置 undefined。返回新对象，绝不原地修改入参（避免污染上游缓存）。
 * 与具体音源无关，是"任意导入音源都不崩"的结构性保证。
 */
export function sanitizeMediaArtwork<T extends Record<string, any>>(item: T): T {
    if (!item) return item;
    let changed = false;
    const next: Record<string, any> = { ...item };
    for (const key of ["artwork", "coverImg", "avatar"] as const) {
        if (key in next && next[key] !== undefined) {
            const clean = sanitizeImageUri(next[key]);
            if (clean !== next[key]) {
                next[key] = clean;
                changed = true;
            }
        }
    }
    return (changed ? next : item) as T;
}
