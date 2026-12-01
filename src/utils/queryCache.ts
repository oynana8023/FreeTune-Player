/**
 * 轻量持久化查询缓存（基于 MMKV，落在 cache 目录，可被系统清理）。
 *
 * 目的：解决「每次冷启动首页都要重新走网络、白屏等待」的体验问题。
 * 策略：stale-while-revalidate —— 命中缓存先秒出，仅在过期/强制时后台刷新。
 */
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";

const store = getOrCreateMMKV("App.QueryCache", true);

export interface ICacheEnvelope<T> {
    data: T;
    ts: number;
}

/** 读取带时间戳的缓存信封；无缓存/损坏返回 null */
export function readEnvelope<T>(key: string): ICacheEnvelope<T> | null {
    try {
        const raw = store.getString(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as ICacheEnvelope<T>;
        if (!parsed || typeof parsed.ts !== "number" || !("data" in parsed)) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

/** 只要数据，不判断新鲜度 */
export function readCache<T>(key: string): T | null {
    return readEnvelope<T>(key)?.data ?? null;
}

/** 缓存是否仍然新鲜 */
export function isFresh(ts: number | undefined | null, ttl: number): boolean {
    if (!ts) return false;
    return Date.now() - ts < ttl;
}

/** 写缓存（自动打时间戳） */
export function writeCache<T>(key: string, data: T): void {
    try {
        store.set(key, JSON.stringify({ data, ts: Date.now() } as ICacheEnvelope<T>));
    } catch {
        // 缓存写入失败不影响主流程
    }
}

/** 删除单条缓存 */
export function removeCache(key: string): void {
    try {
        store.delete(key);
    } catch {
        // ignore
    }
}

/** 常用有效期 */
export const CACHE_TTL = {
    /** 每日惊喜 / Banner：一天 */
    DAILY: 24 * 60 * 60 * 1000,
    /** 推荐歌单 / 排行榜：6 小时 */
    DISCOVER: 6 * 60 * 60 * 1000,
};
