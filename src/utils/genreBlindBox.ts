/**
 * 曲风盲盒 · 全音源通用适配层
 *
 * 设计目标（用户要求）：
 *  - 不绑定/写死任何单一音源：用户导入的音源是任意、不可控的。
 *  - 通用适配每一种音源：只要音源运行时给出「榜单分组 / 榜单标题 / 推荐歌单标签」
 *    里带可识别曲风关键词的数据，就能纳入盲盒池；新增音源无需改代码。
 *  - 曲风完全由音源运行时数据决定；识别不到的来源自动跳过，互不影响。
 *
 * 识别策略（纯关键词匹配，零音源耦合）：
 *  1) getTopLists() 的分组标题 / 榜单标题
 *  2) getRecommendSheetTags() 的分组标题 / tag 名
 *  匹配到曲风 → 用该音源对应能力拉歌。
 *
 * 结果做 stale-while-revalidate 缓存，复用 queryCache，冷启动秒出。
 */

import PluginManager from "@/core/pluginManager";
import { CACHE_TTL, readEnvelope, writeCache } from "@/utils/queryCache";
import {
    getDiscoverCacheKey,
    getMemoryCache,
    setMemoryCache,
} from "@/utils/discoverPrefetch";
import { mapWithConcurrency, withTimeout } from "@/utils/asyncUtils";

type TPlugin = NonNullable<ReturnType<typeof PluginManager.getByHash>>;

/** 单个曲风盲盒 */
export interface IGenreBlindBox {
    genre: string;
    musicList: IMusic.IMusicItem[];
    cover?: string;
    desc: string;
    platform: string;
    key: string;
}

/**
 * 通用曲风词典：关键词(小写包含匹配) → 展示名 + 文案。
 * 覆盖中文音源（QQ/网易云/酷狗/夏风等）与英文音源（Audius 等）常见命名。
 */
const GENRE_DICT: Array<{ name: string; desc: string; keywords: string[] }> = [
    { name: "国风", desc: "国风 DNA 动了，单曲循环到上头", keywords: ["国风", "古风", "中国风", "国潮", "guofeng"] },
    { name: "流行", desc: "流行的味道，越听越上头", keywords: ["流行", "热歌", "金曲", "pop"] },
    { name: "摇滚", desc: "音量调大，让摇滚点燃此刻", keywords: ["摇滚", "金属", "朋克", "rock", "metal", "punk"] },
    { name: "民谣", desc: "一把吉他，一段民谣的慢时光", keywords: ["民谣", "folk", "acoustic"] },
    { name: "电子", desc: "节拍上头，电子让我满血复活", keywords: ["电子", "电音", "舞曲", "edm", "electronic", "techno", "house", "dj"] },
    { name: "嘻哈", desc: "节奏在线，嘻哈专场安排上", keywords: ["嘻哈", "说唱", "rap", "hip-hop", "hiphop", "hip hop", "trap"] },
    { name: "爵士", desc: "微醺时刻，交给爵士", keywords: ["爵士", "蓝调", "布鲁斯", "jazz", "blues"] },
    { name: "古典", desc: "安静下来，听一首古典", keywords: ["古典", "交响", "classical", "orchestral"] },
    { name: "轻音乐", desc: "纯音乐与轻音乐，给耳朵放个假", keywords: ["轻音乐", "纯音乐", "钢琴曲", "instrumental", "piano"] },
    { name: "R&B", desc: "丝滑转音，R&B 刚刚好", keywords: ["r&b", "rnb", "节奏布鲁斯", "soul", "灵魂乐"] },
    { name: "治愈", desc: "累了就听点治愈的歌", keywords: ["治愈", "温暖", "安静", "睡眠", "助眠", "ambient", "氛围", "lo-fi", "lofi", "chill"] },
    { name: "ACG", desc: "二次元的快乐，ACG 懂", keywords: ["动漫", "二次元", "动画", "acg", "ost", "原声", "soundtrack"] },
    { name: "乡村", desc: "推开窗，听一阵乡村的风", keywords: ["乡村", "田园", "country"] },
    { name: "拉丁", desc: "跟着拉丁节奏摇摆起来", keywords: ["拉丁", "latin", "salsa", "reggaeton"] },
    { name: "世界音乐", desc: "足不出户，听见世界", keywords: ["世界音乐", "民族", "world", "worldwide"] },
];

function matchGenre(...titles: Array<string | undefined>): { name: string; desc: string } | null {
    const text = titles.filter(Boolean).join(" ").toLowerCase();
    if (!text.trim()) return null;
    for (const g of GENRE_DICT) {
        if (g.keywords.some(k => text.includes(k.toLowerCase()))) {
            return { name: g.name, desc: g.desc };
        }
    }
    return null;
}

function coverOf(list: IMusic.IMusicItem[]): string | undefined {
    for (const m of list) {
        if (typeof m?.artwork === "string" && m.artwork.length > 0) return m.artwork;
    }
    return undefined;
}

const REQ_TIMEOUT = 6000;
const CONCURRENCY = 2;
const MAX_SOURCES = 14;

interface IGenreSource {
    plugin: TPlugin;
    platform: string;
    genreName: string;
    desc: string;
    kind: "topList" | "tag";
    ref: IMusic.IMusicSheetItemBase;
    key: string;
}

/** 从所有启用音源收集「曲风来源」（只识别，不拉歌，快） */
async function collectGenreSources(): Promise<IGenreSource[]> {
    const plugins = PluginManager.getSortedPluginsWithAbility("getTopLists");
    const sources: IGenreSource[] = [];

    await mapWithConcurrency(plugins, CONCURRENCY, async plugin => {
        const platform = plugin.name;

        // 1) 榜单
        let groups: IMusic.IMusicSheetGroupItem[] = [];
        try {
            groups = await withTimeout(
                Promise.resolve(plugin.methods?.getTopLists?.()),
                REQ_TIMEOUT,
                [] as IMusic.IMusicSheetGroupItem[],
            );
        } catch {
            groups = [];
        }
        (groups ?? []).forEach(group => {
            (group?.data ?? []).forEach(board => {
                const hit = matchGenre(group?.title, board?.title);
                if (hit && board?.id) {
                    sources.push({
                        plugin, platform,
                        genreName: hit.name, desc: hit.desc,
                        kind: "topList", ref: board,
                        key: `${platform}|top|${board.id}`,
                    });
                }
            });
        });

        // 2) 推荐歌单标签（pinned 是 tag 数组；data 是分组，每组 data 是 tag 数组）
        try {
            const tags = await withTimeout(
                Promise.resolve(plugin.methods?.getRecommendSheetTags?.()),
                REQ_TIMEOUT,
                { data: [] } as IPlugin.IGetRecommendSheetTagsResult,
            );
            const pinned = (tags?.pinned ?? []) as IMusic.IMusicSheetItemBase[];
            pinned.forEach(tag => {
                const hit = matchGenre((tag as any)?.title);
                if (hit && tag?.id) {
                    sources.push({
                        plugin, platform,
                        genreName: hit.name, desc: hit.desc,
                        kind: "tag", ref: tag,
                        key: `${platform}|tag|${tag.id}`,
                    });
                }
            });
            (tags?.data ?? []).forEach(group => {
                (group?.data ?? []).forEach(tag => {
                    const hit = matchGenre((tag as any)?.title);
                    if (hit && tag?.id) {
                        sources.push({
                            plugin, platform,
                            genreName: hit.name, desc: hit.desc,
                            kind: "tag", ref: tag,
                            key: `${platform}|tag|${tag.id}`,
                        });
                    }
                });
            });
        } catch {
            /* 单音源无标签能力，跳过 */
        }
    });

    // 同一音源+同一曲风只留一个，避免「国风热门」与「国风tag」重复
    const seen = new Set<string>();
    return sources.filter(s => {
        const k = `${s.platform}|${s.genreName}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    }).slice(0, MAX_SOURCES);
}

/** 从一个曲风来源拉曲目 */
async function musicOfSource(source: IGenreSource): Promise<IGenreBlindBox | null> {
    let list: IMusic.IMusicItem[] = [];
    try {
        if (source.kind === "topList") {
            const detail = await withTimeout(
                Promise.resolve(
                    source.plugin.methods?.getTopListDetail?.(
                        source.ref as IMusic.IMusicSheetItemBase, 1,
                    ),
                ),
                REQ_TIMEOUT,
                null,
            );
            list = detail?.musicList ?? [];
        } else {
            const res = await withTimeout(
                Promise.resolve(
                    source.plugin.methods?.getRecommendSheetsByTag?.(source.ref, 1),
                ),
                REQ_TIMEOUT,
                null,
            );
            const firstSheet = res?.data?.[0];
            if (firstSheet?.id) {
                const detail = await withTimeout(
                    Promise.resolve(
                        source.plugin.methods?.getMusicSheetInfo?.(
                            { ...firstSheet, musicList: firstSheet?.musicList ?? [] },
                            1,
                        ),
                    ),
                    REQ_TIMEOUT,
                    null,
                );
                list = detail?.musicList ?? [];
            }
        }
    } catch {
        return null;
    }

    const usable = list.filter(m => !!m?.id).slice(0, 20);
    if (!usable.length) return null;
    return {
        genre: source.genreName,
        desc: source.desc,
        musicList: usable,
        cover: coverOf(usable),
        platform: source.platform,
        key: source.key,
    };
}

function cacheKey(): string {
    return getDiscoverCacheKey("genreBlindBox");
}

export function getGenreBlindBoxesSync(): IGenreBlindBox[] {
    const mem = getMemoryCache<IGenreBlindBox[]>(cacheKey());
    if (mem?.length) return mem;
    const env = readEnvelope<IGenreBlindBox[]>(cacheKey());
    if (env?.data?.length) return env.data;
    return [];
}

export async function fetchGenreBlindBoxes(): Promise<IGenreBlindBox[]> {
    const sources = await collectGenreSources();
    if (!sources.length) return [];
    const boxes = (
        await mapWithConcurrency(sources, CONCURRENCY, musicOfSource)
    ).filter((b): b is IGenreBlindBox => !!b && b.musicList.length > 0);
    if (boxes.length) {
        setMemoryCache(cacheKey(), boxes);
        writeCache(cacheKey(), boxes);
    }
    return boxes;
}

/** stale-while-revalidate：新鲜缓存直接出，过期/空则后台刷新 */
export function ensureGenreBlindBoxes(): Promise<IGenreBlindBox[]> {
    const cached = getGenreBlindBoxesSync();
    const env = readEnvelope<IGenreBlindBox[]>(cacheKey());
    if (cached.length && env && Date.now() - env.ts < CACHE_TTL.DISCOVER) {
        return Promise.resolve(cached);
    }
    return fetchGenreBlindBoxes()
        .then(fresh => (fresh.length ? fresh : cached))
        .catch(() => cached);
}

/**
 * 曲风权重（v1.0.3.9）：中文 / 华语曲风优先，国外曲风降权。
 * 用户明确希望古风、中国风、流行、华语等中国用户偏好曲风优先出现，
 * 拉丁、世界音乐、乡村等国外曲风降低推荐率。权重用于加权随机。
 */
const GENRE_WEIGHT: Record<string, number> = {
    国风: 12, // 含古风/中国风/国潮
    流行: 12, // 华语流行热歌
    民谣: 9,
    摇滚: 8,
    治愈: 8,
    轻音乐: 7,
    电子: 6,
    嘻哈: 6,
    ACG: 5,
    古典: 5,
    "R&B": 3,
    爵士: 2,
    乡村: 2,
    拉丁: 1,
    世界音乐: 1,
};
const DEFAULT_GENRE_WEIGHT = 4;

function weightOf(box: IGenreBlindBox): number {
    return GENRE_WEIGHT[box.genre] ?? DEFAULT_GENRE_WEIGHT;
}

/**
 * 加权随机取一个盲盒（中文曲风概率更高）。
 * - excludeKey 保证「换一批」不重复
 * - preferGenres 可进一步锁定某些曲风（如「换一个国风」），留作扩展
 */
export function pickBlindBox(
    boxes: IGenreBlindBox[],
    excludeKey?: string,
    preferGenres?: string[],
): IGenreBlindBox | null {
    if (!boxes.length) return null;
    let pool = boxes;
    if (boxes.length > 1 && excludeKey) {
        const others = boxes.filter(b => b.key !== excludeKey);
        if (others.length) pool = others;
    }
    if (preferGenres?.length) {
        const preferred = pool.filter(b => preferGenres.includes(b.genre));
        if (preferred.length) pool = preferred;
    }
    const weights = pool.map(weightOf);
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
}
