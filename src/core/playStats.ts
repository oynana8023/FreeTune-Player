import { atom, getDefaultStore, useAtomValue } from "jotai";

import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { safeParse, safeStringify } from "@/utils/jsonUtil";

/**
 * 播放统计（"听歌时光机"的数据源）
 *
 * 上游 MusicFree 只有"最近播放"列表，没有任何累计统计，
 * 所以「播放时长」「播放最多排行」需要自己记账：
 * - 播放次数：每次真正开始播放（trackPlayer 取流成功）记 1 次
 * - 播放时长：播放中按 1s 心跳累加（seek 造成的跳变会被过滤掉）
 *
 * 存储用 MMKV 同步写，为避免每秒落盘，内存累加 + 5s 防抖刷盘。
 */

export interface IPlayStatEntry {
    /** platform@id，同一首歌跨源的唯一键 */
    key: string;
    platform: string;
    id: string;
    title: string;
    artist?: string;
    artwork?: string;
    playCount: number;
    listenMs: number;
    lastPlayedAt: number;
}

export interface IPlayStatsData {
    /** 累计播放时长（毫秒） */
    totalListenMs: number;
    /** 累计播放次数 */
    totalPlayCount: number;
    /** 按播放次数倒序 */
    entries: IPlayStatEntry[];
    /** 24 小时各时段播放次数（索引 0-23），用于「音乐时光机」时段分析 */
    hourCounts: number[];
}

const EMPTY_STATS: IPlayStatsData = {
    totalListenMs: 0,
    totalPlayCount: 0,
    entries: [],
    hourCounts: new Array(24).fill(0),
};

const MAX_ENTRIES = 200;
const FLUSH_DELAY = 5000;

const statsStore = getOrCreateMMKV("music.PlayStats");
const playStatsAtom = atom<IPlayStatsData>(EMPTY_STATS);

let cache: IPlayStatsData = EMPTY_STATS;
let initialized = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function cloneEmpty(): IPlayStatsData {
    return {
        totalListenMs: 0,
        totalPlayCount: 0,
        entries: [],
        hourCounts: new Array(24).fill(0),
    };
}

/**
 * 兼容旧版本数据：早期没有 hourCounts 字段。
 *
 * 【统计一致性修复】旧数据 totalPlayCount>0 但 hourCounts 缺失时，若直接补 0，
 * 会出现「播放次数 N」与「时段柱状图全 0 / 对不上」的逻辑矛盾。
 * 这里在缺失时把历史播放次数归入当前 hour，保证总数与时段分布自洽；
 * 已有 hourCounts 时按原值读取并夹紧到非负整数。
 */
function normalizeHourCounts(
    raw: number[] | undefined,
    fallbackTotalPlayCount = 0,
): number[] {
    const result = new Array(24).fill(0);
    if (Array.isArray(raw) && raw.some(n => Number(n) > 0)) {
        for (let i = 0; i < 24; i++) {
            result[i] = Math.max(0, Math.floor(Number(raw[i]) || 0));
        }
        return result;
    }
    // 无有效时段数据：把历史播放数归入当前小时，避免与总数矛盾
    if (fallbackTotalPlayCount > 0) {
        result[new Date().getHours()] = Math.floor(fallbackTotalPlayCount);
    }
    return result;
}

function load(): IPlayStatsData {
    if (initialized) {
        return cache;
    }
    initialized = true;
    const raw = statsStore.getString("stats");
    const parsed = raw ? (safeParse(raw) as IPlayStatsData | null) : null;
    if (parsed && Array.isArray(parsed.entries)) {
        cache = {
            totalListenMs: parsed.totalListenMs || 0,
            totalPlayCount: parsed.totalPlayCount || 0,
            entries: parsed.entries,
            hourCounts: normalizeHourCounts(
                parsed.hourCounts,
                parsed.totalPlayCount || 0,
            ),
        };
    } else {
        cache = cloneEmpty();
    }
    getDefaultStore().set(playStatsAtom, cache);
    return cache;
}

function flush() {
    if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
    }
    statsStore.set("stats", safeStringify(cache));
    // 只在刷盘时推给 UI，避免每秒重渲染
    getDefaultStore().set(playStatsAtom, { ...cache, entries: [...cache.entries] });
}

function scheduleFlush() {
    if (flushTimer) {
        return;
    }
    flushTimer = setTimeout(() => {
        flushTimer = null;
        flush();
    }, FLUSH_DELAY);
}

function entryKey(item: IMusic.IMusicItem) {
    return `${item.platform ?? "local"}@${item.id}`;
}

const PlayStats = {
    /** 记录一次播放（取流成功时调用） */
    recordPlay(item: IMusic.IMusicItem) {
        load();
        const key = entryKey(item);
        let entry = cache.entries.find(it => it.key === key);
        if (!entry) {
            entry = {
                key,
                platform: item.platform ?? "local",
                id: item.id,
                title: item.title,
                artist: item.artist,
                artwork: item.artwork,
                playCount: 0,
                listenMs: 0,
                lastPlayedAt: 0,
            };
            cache.entries.push(entry);
        }
        entry.title = item.title || entry.title;
        entry.artist = item.artist ?? entry.artist;
        entry.artwork = item.artwork ?? entry.artwork;
        entry.playCount += 1;
        entry.lastPlayedAt = Date.now();
        cache.totalPlayCount += 1;
        // 时段统计：按本地时间的小时累加
        cache.hourCounts[new Date().getHours()] += 1;

        // 只保留播放最多的前 N 首
        cache.entries.sort((a, b) => b.playCount - a.playCount);
        if (cache.entries.length > MAX_ENTRIES) {
            cache.entries.length = MAX_ENTRIES;
        }
        scheduleFlush();
    },

    /** 累加收听时长（毫秒），item 用于把时长记到具体歌曲上 */
    addListenTime(ms: number, item?: IMusic.IMusicItem | null) {
        if (!(ms > 0)) {
            return;
        }
        load();
        cache.totalListenMs += ms;
        if (item) {
            const entry = cache.entries.find(it => it.key === entryKey(item));
            if (entry) {
                entry.listenMs += ms;
            }
        }
        scheduleFlush();
    },

    /** 立刻落盘（退出/切后台时调用） */
    flush,

    get stats(): IPlayStatsData {
        return load();
    },

    reset() {
        cache = cloneEmpty();
        flush();
    },
};

export function usePlayStats(): IPlayStatsData {
    return useAtomValue(playStatsAtom);
}

/** 累计收听时长格式化为「x 小时 y 分」 */
export function formatListenDuration(ms: number): string {
    const totalMinutes = Math.floor(ms / 60000);
    if (totalMinutes < 60) {
        return `${totalMinutes} 分钟`;
    }
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return minutes ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`;
}

export default PlayStats;
