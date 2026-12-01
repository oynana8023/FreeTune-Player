import PluginManager from "@/core/pluginManager";
import {
    CACHE_TTL,
    isFresh,
    readCache,
    readEnvelope,
    writeCache,
} from "@/utils/queryCache";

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

/** 用启用插件的 hash 组成缓存 key 后缀，插件变动后缓存自动失效 */
function cacheKey(): string {
    try {
        const hashes = PluginManager.getSortedPluginsWithAbility("getTopLists")
            .map(p => p.hash)
            .sort()
            .join(",");
        return `discover.surpriseSongs.${hashes}`;
    } catch {
        return "discover.surpriseSongs";
    }
}

/** 真正走网络：并发遍历所有插件榜单随机抽歌（并发替代串行，显著加速首屏） */
async function fetchFromNetwork(count: number): Promise<IMusic.IMusicItem[]> {
    const plugins = PluginManager.getSortedPluginsWithAbility("getTopLists");

    // 并发拉取每个插件抽中的榜单详情，避免串行逐个 await 拖慢首屏
    const perPlugin = await Promise.all(
        plugins.map(async plugin => {
            try {
                const groups = await plugin.methods?.getTopLists?.();
                const boards = (groups ?? []).flatMap(g => g?.data ?? []);
                const picked = shuffle(boards).slice(0, 4);
                const details = await Promise.all(
                    picked.map(board =>
                        plugin.methods?.getTopListDetail?.(board, 1).catch(() => null),
                    ),
                );
                return details.flatMap(d => d?.musicList ?? []);
            } catch {
                return [] as IMusic.IMusicItem[];
            }
        }),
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
 * 拉取「每日惊喜」列表（带持久化缓存 + 后台刷新）。
 * @param count 数量
 * @param force 换一批时强制重新抽取并刷新缓存
 */
export async function fetchSurpriseSongs(
    count = 30,
    force = false,
): Promise<IMusic.IMusicItem[]> {
    const key = cacheKey();
    const env = readEnvelope<IMusic.IMusicItem[]>(key);
    const cached = env?.data;

    // 命中且未过期：直接用缓存
    if (!force && cached?.length && isFresh(env?.ts, CACHE_TTL.DAILY)) {
        return cached.slice(0, count);
    }

    // 有过期缓存：先返回旧数据展示，后台静默刷新
    if (!force && cached?.length) {
        refreshInBackground(key, count);
        return cached.slice(0, count);
    }

    // 无缓存或强制刷新：走网络
    const list = await fetchFromNetwork(count);
    if (list.length) {
        writeCache(key, list);
    }
    return list;
}

/** 后台静默刷新，不阻塞调用方 */
function refreshInBackground(key: string, count: number) {
    fetchFromNetwork(count)
        .then(list => {
            if (list.length) writeCache(key, list);
        })
        .catch(() => {});
}

/**
 * 拉取 Banner 用的前 n 首推荐歌。
 * 首屏同步读缓存立即返回；无缓存时后台拉取并通过 onData 回调更新。
 */
export function getBannerSongsSync(
    n = 3,
): IMusic.IMusicItem[] | null {
    const cached = readCache<IMusic.IMusicItem[]>(cacheKey());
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
