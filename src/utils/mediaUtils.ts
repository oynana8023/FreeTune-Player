import {
    internalSerializeKey,
    localPluginPlatform,
} from "@/constants/commonConst";
import { getMediaExtraProperty } from "./mediaExtra";

/**
 * 获取媒体资源的唯一key
 * @param mediaItem 
 * @returns 
 */
export function getMediaUniqueKey(mediaItem: ICommon.IMediaBase) {
    return `${mediaItem.platform}@${mediaItem.id}`;
}

/**
 * 解析媒体资源的唯一key
 * @param key 
 * @returns 
 */
export function parseMediaUniqueKey(key: string): ICommon.IMediaBase {
    try {
        const str = JSON.parse(key.trim());
        let platform, id;
        if (typeof str === "string") {
            [platform, id] = str.split("@");
        } else {
            platform = str?.platform;
            id = str?.id;
        }
        if (!platform || !id) {
            throw new Error("mediakey不完整");
        }
        return {
            platform,
            id,
        };
    } catch (e: any) {
        throw e;
    }
}

/**
 * 比较两个媒体资源是否相同
 * @param a 
 * @param b 
 * @returns 
 */
export function isSameMediaItem(
    a: ICommon.IMediaBase | null | undefined,
    b: ICommon.IMediaBase | null | undefined,
) {
    // eslint-disable-next-line eqeqeq
    return !!(a && b && a.id == b.id && a.platform === b.platform);
}


/** 获取复位的mediaItem */
export function resetMediaItem<T extends ICommon.IMediaBase>(
    mediaItem: T,
    platform?: string,
    newObj?: boolean,
): T {
    // 本地音乐不做处理
    if (
        mediaItem.platform === localPluginPlatform ||
        platform === localPluginPlatform
    ) {
        return newObj ? { ...mediaItem } : mediaItem;
    }
    if (!newObj) {
        mediaItem.platform = platform ?? mediaItem.platform;
        mediaItem[internalSerializeKey] = undefined;
        return mediaItem;
    } else {
        return {
            ...mediaItem,
            platform: platform ?? mediaItem.platform,
            [internalSerializeKey]: undefined,
        };
    }
}

/**
 * 获取媒体资源的本地路径，如果本地路径不存在，则返回null
 * @param mediaItem 
 * @returns 
 */
export function getLocalPath(mediaItem: ICommon.IMediaBase) {
    if (!mediaItem) {
        return null;
    }

    // 如果本身就是一个内部音乐
    if (mediaItem.url && (mediaItem.url.startsWith("file://") || mediaItem.url.startsWith("content://"))) {
        return mediaItem.url;
    }

    // 尝试从内部数据中获取 -- legacy logic
    const legacyLocalPath = mediaItem?.[internalSerializeKey]?.localPath;
    if (legacyLocalPath && typeof legacyLocalPath === "string") {
        return legacyLocalPath;
    }

    // 从附加信息中获取
    const localPathInMediaExtra = getMediaExtraProperty(mediaItem, "localPath");

    return localPathInMediaExtra ?? null;
}

/**
 * 判断一个音源 URL 是否是 ExoPlayer 真正能加载的。
 *
 * 【坏链容错 v1.0.3.10】音源脚本在"无版权/VIP/付费/地区限制"时会返回
 * musicfree:// 这类占位协议（并非 http），原样塞给播放器会触发
 * `unknown protocol: musicfree` 的 fatal Source error，撕扯播放状态、
 * 连带通知栏反复重建。这里在解析层就把它判为"无源"，绝不进播放器。
 *
 * 放行：http/https 网络音频、file/content 本地文件、App 内部占位源
 * （proposed-audio 起播占位 / fake-audio 队尾哨兵，二者由 App 自己塞入，
 *  生命周期极短或被当作"播完"标记，不算坏链）。
 * 拦截：其余一切（尤其是音源返回的 musicfree:// 占位协议）。
 */
export function isPlayableUrl(url: unknown): boolean {
    if (typeof url !== "string") {
        return false;
    }
    const u = url.trim();
    if (!u) {
        return false;
    }
    if (/^https?:\/\//i.test(u)) {
        return true;
    }
    if (/^file:\/\//i.test(u) || /^content:\/\//i.test(u)) {
        return true;
    }
    // App 内部占位源显式放行
    if (
        u === "musicfree://proposed-audio" ||
        u === "musicfree://fake-audio"
    ) {
        return true;
    }
    return false;
}