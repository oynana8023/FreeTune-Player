/**
 * 曲风盲盒 · 全音源通用适配层
 *
 * 设计目标（用户要求）：
 *  - 不绑定/写死任何单一音源：用户导入的音源是任意、不可控的。
 *  - 通用适配每一种音源：只要音源运行时给出「榜单分组 / 榜单标题 / 推荐歌单标签」
 *    里带可识别曲风关键词的数据，就能纳入盲盒池；新增音源无需改代码。
 *  - 曲风完全由音源运行时数据决定；识别不到的来源自动跳过，互不影响。
 *
 * 三处关键升级：
 *  1) 一个曲风聚合多个「别名歌单」：国风∪中国风∪古风∪国潮、流行∪华语流行∪粤语流行……
 *     合并去重后曲目数翻倍，解决「一个曲风歌太少」。
 *  2) 盲盒粒度 = 曲风 × 平台：同一曲风在不同音源平台各成一个盲盒，
 *     「换曲风」时跨平台随机，听到各平台收录差异。
 *  3) 曲风加权选取按「曲风」聚合，避免某曲风因平台多而概率虚高。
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

/** 单个曲风盲盒（粒度 = 曲风 × 平台，内容是该平台下多个别名来源的合并去重） */
export interface IGenreBlindBox {
    genre: string;
    musicList: IMusic.IMusicItem[];
    cover?: string;
    desc: string;
    platform: string;
    key: string;
    /** 聚合了多少个别名歌单来源（>=1；旧缓存可能没有此字段） */
    sourceCount?: number;
}

/**
 * 通用曲风词典：关键词(小写包含匹配) → 展示名 + 文案。
 * 一个曲风的 keywords 就是它的「别名集合」：命中的每一个别名榜/标签都会被拉歌并合并。
 * 覆盖中文音源（QQ/网易云/酷狗/夏风等）与英文音源（Audius 等）常见命名。
 */
const GENRE_DICT: Array<{ name: string; desc: string; keywords: string[] }> = [
    {
        name: "国风",
        desc: "国风 DNA 动了，单曲循环到上头",
        keywords: ["国风", "古风", "中国风", "国潮", "古韵", "汉服", "guofeng"],
    },
    {
        name: "流行",
        desc: "流行的味道，越听越上头",
        keywords: ["流行", "华语流行", "粤语流行", "热歌", "金曲", "pop"],
    },
    {
        name: "摇滚",
        desc: "音量调大，让摇滚点燃此刻",
        keywords: ["摇滚", "金属", "朋克", "摇滚乐", "rock", "metal", "punk"],
    },
    {
        name: "民谣",
        desc: "一把吉他，一段民谣的慢时光",
        keywords: ["民谣", "folk", "acoustic"],
    },
    {
        name: "电子",
        desc: "节拍上头，电子让我满血复活",
        keywords: ["电子", "电音", "舞曲", "edm", "electronic", "techno", "house", "dj"],
    },
    {
        name: "嘻哈",
        desc: "节奏在线，嘻哈专场安排上",
        keywords: ["嘻哈", "说唱", "rap", "hip-hop", "hiphop", "hip hop", "trap"],
    },
    {
        name: "爵士",
        desc: "微醺时刻，交给爵士",
        keywords: ["爵士", "蓝调", "布鲁斯", "jazz", "blues"],
    },
    {
        name: "古典",
        desc: "安静下来，听一首古典",
        keywords: ["古典", "交响", "classical", "orchestral"],
    },
    {
        name: "轻音乐",
        desc: "纯音乐与轻音乐，给耳朵放个假",
        keywords: ["轻音乐", "纯音乐", "钢琴曲", "instrumental", "piano"],
    },
    {
        name: "R&B",
        desc: "丝滑转音，R&B 刚刚好",
        keywords: ["r&b", "rnb", "节奏布鲁斯", "soul", "灵魂乐"],
    },
    {
        name: "治愈",
        desc: "累了就听点治愈的歌",
        keywords: ["治愈", "温暖", "安静", "睡眠", "助眠", "ambient", "氛围", "lo-fi", "lofi", "chill"],
    },
    {
        name: "ACG",
        desc: "二次元的快乐，ACG 懂",
        keywords: ["动漫", "二次元", "动画", "acg", "ost", "原声", "soundtrack"],
    },
    {
        name: "乡村",
        desc: "推开窗，听一阵乡村的风",
        keywords: ["乡村", "田园", "country"],
    },
    {
        name: "拉丁",
        desc: "跟着拉丁节奏摇摆起来",
        keywords: ["拉丁", "latin", "salsa", "reggaeton"],
    },
    {
        name: "世界音乐",
        desc: "足不出户，听见世界",
        keywords: ["世界音乐", "民族", "world", "worldwide"],
    },
];

/** matchGenre 命中结果：alias = 命中的具体别名标题，用于区分同曲风下不同来源 */
interface IGenreHit {
    name: string;
    desc: string;
    alias: string;
}

function matchGenre(...titles: Array<string | undefined>): IGenreHit | null {
    const valid = titles.filter((t): t is string => !!t && !!t.trim());
    const text = valid.join(" ").toLowerCase();
    if (!text.trim()) return null;
    for (const g of GENRE_DICT) {
        const hitKeyword = g.keywords.find(k => text.includes(k.toLowerCase()));
        if (hitKeyword) {
            // 找到命中的原始标题（如「华语流行榜」），作为该来源的别名标识
            const alias =
                valid.find(t =>
                    g.keywords.some(k => t.toLowerCase().includes(k.toLowerCase())),
                ) ?? hitKeyword;
            return { name: g.name, desc: g.desc, alias };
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

const REQ_TIMEOUT = 5000;
const CONCURRENCY = 3;
/** 收集阶段保留的最大来源数（识别很快，放宽以便聚合更多别名） */
const MAX_COLLECT_SOURCES = 64;
/** 每个「曲风×平台」盲盒最多合并几个别名来源 */
const MAX_SOURCES_PER_BOX = 2;
/** 最终盲盒数量上限 */
const MAX_BOXES = 14;

interface IGenreSource {
    plugin: TPlugin;
    platform: string;
    genreName: string;
    desc: string;
    /** 命中的具体别名标题（国风榜/古风精选/中国风…） */
    alias: string;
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
                        genreName: hit.name, desc: hit.desc, alias: hit.alias,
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
                        genreName: hit.name, desc: hit.desc, alias: hit.alias,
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
                            genreName: hit.name, desc: hit.desc, alias: hit.alias,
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

    // 去重：同一 平台 + 同一 ref id 只留一个（不同别名标题的歌单都保留，供聚合）
    const seen = new Set<string>();
    return sources.filter(s => {
        if (seen.has(s.key)) return false;
        seen.add(s.key);
        return true;
    }).slice(0, MAX_COLLECT_SOURCES);
}

/**
 * 把来源按「曲风 × 平台」聚合成组；组内保留不同别名的歌单（最多 MAX_SOURCES_PER_BOX）。
 * 组间按曲风轮转排序，保证盲盒池曲风多样，不被单一曲风占满。
 */
function aggregateSources(sources: IGenreSource[]): IGenreSource[][] {
    const byGenrePlatform = new Map<string, IGenreSource[]>();
    sources.forEach(s => {
        const k = `${s.genreName}|${s.platform}`;
        const arr = byGenrePlatform.get(k) ?? [];
        arr.push(s);
        byGenrePlatform.set(k, arr);
    });

    const groups: IGenreSource[][] = [];
    byGenrePlatform.forEach(arr => {
        const seenAlias = new Set<string>();
        const picked = arr.filter(s => {
            if (seenAlias.has(s.alias)) return false;
            seenAlias.add(s.alias);
            return true;
        }).slice(0, MAX_SOURCES_PER_BOX);
        if (picked.length) groups.push(picked);
    });

    // 按曲风 round-robin，保证曲风多样
    const byGenre = new Map<string, IGenreSource[][]>();
    groups.forEach(g => {
        const genre = g[0].genreName;
        const arr = byGenre.get(genre) ?? [];
        arr.push(g);
        byGenre.set(genre, arr);
    });
    const genreArrays = Array.from(byGenre.values());
    const ordered: IGenreSource[][] = [];
    for (let i = 0; ordered.length < groups.length; i++) {
        let added = false;
        for (const arr of genreArrays) {
            if (i < arr.length) {
                ordered.push(arr[i]);
                added = true;
            }
        }
        if (!added) break;
    }
    return ordered.slice(0, MAX_BOXES);
}

/** 拉单个来源的曲目（只拉歌，不组装盲盒） */
async function fetchSourceMusic(source: IGenreSource): Promise<IMusic.IMusicItem[]> {
    try {
        let list: IMusic.IMusicItem[] = [];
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
        return list.filter(m => !!m?.id);
    } catch {
        return [];
    }
}

/** 把一个「曲风×平台」组里的多个别名来源拉歌、合并、去重，组装成一个盲盒 */
async function musicOfGroup(group: IGenreSource[]): Promise<IGenreBlindBox | null> {
    const lists = await mapWithConcurrency(group, CONCURRENCY, fetchSourceMusic);
    const merged: IMusic.IMusicItem[] = [];
    const seen = new Set<string>();
    lists.forEach(list => {
        list.forEach(m => {
            const dedupKey = `${m.platform ?? ""}-${m.id}`;
            if (seen.has(dedupKey)) return;
            seen.add(dedupKey);
            merged.push(m);
        });
    });
    const usable = merged.slice(0, 30);
    if (!usable.length) return null;
    const first = group[0];
    return {
        genre: first.genreName,
        desc: first.desc,
        musicList: usable,
        cover: coverOf(usable),
        platform: first.platform,
        key: `${first.genreName}|${first.platform}`,
        sourceCount: group.length,
    };
}

function cacheKey(): string {
    // v2 后缀已在 getDiscoverCacheKey 内统一处理，预热与数据源共用同一个 key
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
    const groups = aggregateSources(sources);
    const boxes = (
        await mapWithConcurrency(groups, CONCURRENCY, musicOfGroup)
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
 * 曲风权重：中文 / 华语曲风优先，国外曲风降权。
 * 用户希望古风、中国风、流行、华语等中国用户偏好曲风优先出现。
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

function weightOf(genre: string): number {
    return GENRE_WEIGHT[genre] ?? DEFAULT_GENRE_WEIGHT;
}

/**
 * 两级加权随机选一个盲盒：
 *  1) 先按「曲风」聚合权重选曲风（中文优先，且不让某曲风因平台多而概率虚高）
 *  2) 再在该曲风的各平台盲盒里随机（跨平台 → 听到各平台收录差异）
 *
 * - excludeKey：排除当前盲盒；若当前曲风只有一个平台，则退到其它曲风，保证一定能换。
 * - preferGenres：可锁定某些曲风，留作扩展。
 */
export function pickBlindBox(
    boxes: IGenreBlindBox[],
    excludeKey?: string,
    preferGenres?: string[],
): IGenreBlindBox | null {
    if (!boxes.length) return null;
    let pool = boxes;
    if (preferGenres?.length) {
        const preferred = pool.filter(b => preferGenres.includes(b.genre));
        if (preferred.length) pool = preferred;
    }

    // 按曲风分组
    const byGenre = new Map<string, IGenreBlindBox[]>();
    pool.forEach(b => {
        const arr = byGenre.get(b.genre) ?? [];
        arr.push(b);
        byGenre.set(b.genre, arr);
    });

    let genreKeys = Array.from(byGenre.keys());
    // 若当前曲风只有当前这一个盲盒，换曲风时必须换到别的曲风
    if (excludeKey && genreKeys.length > 1) {
        const viable = genreKeys.filter(g =>
            (byGenre.get(g) ?? []).some(b => b.key !== excludeKey),
        );
        if (viable.length) genreKeys = viable;
    }

    // 第 1 级：曲风加权
    const weights = genreKeys.map(weightOf);
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    let pickedGenre = genreKeys[genreKeys.length - 1];
    for (let i = 0; i < genreKeys.length; i++) {
        r -= weights[i];
        if (r <= 0) {
            pickedGenre = genreKeys[i];
            break;
        }
    }

    // 第 2 级：该曲风下跨平台随机，排除当前盲盒
    let candidates = byGenre.get(pickedGenre) ?? [];
    if (candidates.length > 1 && excludeKey) {
        const others = candidates.filter(b => b.key !== excludeKey);
        if (others.length) candidates = others;
    }
    return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
}
