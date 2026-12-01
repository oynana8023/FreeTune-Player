/**
 * 发现页数据预加载（解决「启动后首页先是空的、要等拉取」）
 *
 * 思路：用户点开 App 后启动页有几秒窗口期。在 bootstrap 里插件就绪的那一刻，
 * 就把上次的发现页缓存（Banner 歌曲 / 推荐歌单 / 排行榜）从 MMKV 读进内存快照。
 * 首页各板块挂载时同步读这份内存快照 —— 不需要等 effect、不需要等网络，
 * 首帧就能渲染出上次的数据，真正做到「点开即有」。
 *
 * 同时统一发现页三类缓存的 key 计算，避免各模块各算一套导致预热读不到。
 */
import PluginManager from "@/core/pluginManager";
import { readEnvelope, writeCache } from "@/utils/queryCache";

export type DiscoverCacheType =
    | "surpriseSongs"
    | "recommendSheets"
    | "topList";

/** 统一计算发现页缓存 key（插件指纹隔离，插件变动自动失效） */
export function getDiscoverCacheKey(type: DiscoverCacheType): string {
    const ability =
        type === "recommendSheets"
            ? "getRecommendSheetsByTag"
            : "getTopLists";
    let hashes = "";
    try {
        hashes = PluginManager.getSortedPluginsWithAbility(ability)
            .map(p => p.hash)
            .sort()
            .join(",");
    } catch {
        // 插件系统未就绪时退化为无后缀 key，与数据源侧保持一致
    }
    return `discover.${type}.${hashes}`;
}

/** 内存快照：key -> data（只存 data，新鲜度判断仍在各数据源侧） */
const memory = new Map<string, unknown>();

/** 写入内存快照（数据源写缓存时同步调用，保证内存与磁盘一致） */
export function setMemoryCache<T>(key: string, data: T): void {
    memory.set(key, data);
}

/** 同步读内存快照；未预热返回 undefined */
export function getMemoryCache<T>(key: string): T | undefined {
    return memory.get(key) as T | undefined;
}

/**
 * 预热：把三类发现页缓存从磁盘读进内存。
 * 必须在插件 setup 完成后调用（key 依赖插件指纹）。
 * 同步、轻量，仅 3 次 MMKV 读取。
 */
export function prefetchDiscoverData(): void {
    (["surpriseSongs", "recommendSheets", "topList"] as const).forEach(
        type => {
            const key = getDiscoverCacheKey(type);
            try {
                const env = readEnvelope(key);
                if (env?.data) {
                    memory.set(key, env.data);
                }
            } catch {
                // 单条预热失败不影响其它
            }
        },
    );
}

/** 写磁盘缓存 + 同步内存快照，一步到位 */
export function writeDiscoverCache<T>(key: string, data: T): void {
    writeCache(key, data);
    setMemoryCache(key, data);
}
