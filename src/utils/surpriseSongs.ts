import PluginManager from "@/core/pluginManager";
import { readEnvelope } from "@/utils/queryCache";
import {
    getDiscoverCacheKey,
    getMemoryCache,
    writeDiscoverCache,
} from "@/utils/discoverPrefetch";
import {
    mapWithConcurrency,
    withTimeout,
    withTimeoutKeepFetching,
} from "@/utils/asyncUtils";

/**
 * 「每日惊喜」数据源：从所有已安装音源插件的排行榜里随机抽歌。
 *
 * 每个插件随机抽最多 4 个榜单的第一页，合并、按 platform-id 去重、
 * 洗牌后截取。随机才惊喜，所以不做任何热度加权。
 *
 * 缓存策略（stale-while-revalidate）：
 * - 拉取结果按「当前启用的插件指纹」持久化到 MMKV，冷启动先秒出缓存，
 *   只有缓存过期/为空时才真正走网络；过期数据先展示、后台静默刷新。
 * - 这样重启 App 不再每次都重新请求所有插件榜单，显著加快首屏。
 * - Banner 与「每日惊喜」页共用同一份持久化列表，进入页面不会「货不对板」。
 */

/** 简单洗牌（Fisher-Yates） */
function shuffle<T>(list: T[]): T[] {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

/** 缓存 key（统一由 discoverPrefetch 计算，保证预热能读到） */
function cacheKey(): string {
    return getDiscoverCacheKey("surpriseSongs");
}

/** 单个插件/单次榜单请求的超时上限（毫秒）——防止请求 hang 住拖死刷新 */
const REQ_TIMEOUT = 6000;
/** 并发上限：避免一次刷新发起几十个请求把 JS 线程打满 */
const CONCURRENCY = 2;

/** 真正走网络：受控并发遍历插件榜单随机抽歌，每个请求都有超时保护 */
async function fetchFromNetwork(count: number): Promise<IMusic.IMusicItem[]> {
    const plugins = PluginManager.getSortedPluginsWithAbility("getTopLists");

    // 并发上限 + 超时：既快又不会瞬时打满线程；单个请求 hang 也会在 6s 内结束
    const perPlugin = await mapWithConcurrency(
        plugins,
        CONCURRENCY,
        async plugin => {
            try {
                const groups = await withTimeout(
                    Promise.resolve(plugin.methods?.getTopLists?.()),
                    REQ_TIMEOUT,
                    [] as IMusic.IMusicSheetGroupItem[],
                );
                const boards = (groups ?? []).flatMap(g => g?.data ?? []);
                const picked = shuffle(boards).slice(0, 4);
                const details = await mapWithConcurrency(
                    picked,
                    CONCURRENCY,
                    board =>
                        withTimeout(
                            Promise.resolve(
                                plugin.methods?.getTopListDetail?.(board, 1),
                            ).catch(() => null),
                            REQ_TIMEOUT,
                            null,
                        ),
                );
                return details.flatMap(d => d?.musicList ?? []);
            } catch {
                return [] as IMusic.IMusicItem[];
            }
        },
    );
    const collected = perPlugin.flat();

    const seen = new Set<string>();
    const unique = collected.filter(item => {
        if (!item?.id) {
            return false;
        }
        const key = `${item.platform}-${item.id}`;
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });

    return shuffle(unique).slice(0, count);
}

/**
 * 拉取「每日惊喜」列表（持久化缓存 + 后台静默刷新）。
 *
 * 关键行为（stale-while-revalidate）：
 * - 有缓存（无论是否强制）：立即返回旧数据让前台秒出、转圈马上结束；
 *   同时后台继续慢慢拉取新数据，落地后通过 writeDiscoverCache 通知页面刷新。
 *   因此下拉刷新「不会停在中途」，只是把获取新内容放到后台完成。
 * - 无缓存（首次）：必须等一次网络，用 withTimeoutKeepFetching 设前台上限，
 *   超时先放行，但请求仍在后台跑完并落地。
 *
 * @param count 数量
 * @param force 换一批 / 下拉刷新时强制重新抽取
 */
export async function fetchSurpriseSongs(
    count = 30,
    force = false,
): Promise<IMusic.IMusicItem[]> {
    const key = cacheKey();
    const env = readEnvelope<IMusic.IMusicItem[]>(key);
    const cached = env?.data;

    // 有缓存：前台立即用旧数据（新鲜或过期都一样先出），后台续跑刷新
    if (cached?.length) {
        refreshInBackground(key, count);
        return cached.slice(0, count);
    }

    // 无缓存（首次）：前台限时等待，后台不中断地跑完并落地
    return withTimeoutKeepFetching(
        fetchFromNetwork(count),
        8000,
        [] as IMusic.IMusicItem[],
        list => {
            if (list.length) writeDiscoverCache(key, list);
        },
    );
}

/**
 * 后台静默刷新：不阻塞调用方，跑完后落地缓存并通知页面。
 *
 * 防重入：下拉刷新、Banner 挂载、dataVersion 变化都可能同时触发刷新，
 * 若不拦截，多次 fetchFromNetwork 叠加会发起成倍的请求（每个插件×多个榜单详情），
 * 既拖慢网络又让 JS 线程被陆续返回的回调和 setState 反复打断 —— 表现为"刷新卡顿"。
 * 同一时刻只允许一个后台刷新在飞，后续调用直接忽略。
 */
let backgroundRefreshing = false;
function refreshInBackground(key: string, count: number) {
    if (backgroundRefreshing) {
        return;
    }
    backgroundRefreshing = true;
    fetchFromNetwork(count)
        .then(list => {
            if (list.length) writeDiscoverCache(key, list);
        })
        .catch(() => {})
        .finally(() => {
            backgroundRefreshing = false;
        });
}

/**
 * 拉取 Banner 用的前 n 首推荐歌（同步）。
 * 优先读内存快照（启动时已预热），其次读磁盘缓存——两者都命中则首帧直接出数据。
 */
export function getBannerSongsSync(
    n = 3,
): IMusic.IMusicItem[] | null {
    const key = cacheKey();
    const cached =
        getMemoryCache<IMusic.IMusicItem[]>(key) ??
        readEnvelope<IMusic.IMusicItem[]>(key)?.data;
    return cached?.length ? cached.slice(0, n) : null;
}

/**
 * 确保有 Banner 数据：无缓存时拉取，有缓存时仅过期才后台刷新。
 * @param force 下拉刷新时强制走网络拉新数据
 */
export async function ensureBannerSongs(
    n = 3,
    force = false,
): Promise<IMusic.IMusicItem[]> {
    const list = await fetchSurpriseSongs(30, force);
    return list.slice(0, n);
}
