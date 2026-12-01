import PluginManager from "@/core/pluginManager";

/**
 * 「每日惊喜」数据源：从所有已安装音源插件的排行榜里随机抽歌。
 *
 * 每个插件随机抽最多 4 个榜单的第一页，合并、按 platform-id 去重、
 * 洗牌后截取。随机才惊喜，所以不做任何热度加权。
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

/** 从全部插件榜单随机抽取歌曲，抽不满时有多少给多少 */
export async function fetchSurpriseSongs(
    count = 30,
): Promise<IMusic.IMusicItem[]> {
    const plugins = PluginManager.getSortedPluginsWithAbility("getTopLists");
    const collected: IMusic.IMusicItem[] = [];

    for (const plugin of plugins) {
        if (collected.length >= count) {
            break;
        }
        try {
            const groups = await plugin.methods?.getTopLists?.();
            const boards = (groups ?? []).flatMap(g => g?.data ?? []);
            for (const board of shuffle(boards).slice(0, 4)) {
                if (collected.length >= count) {
                    break;
                }
                try {
                    const detail = await plugin.methods?.getTopListDetail?.(
                        board,
                        1,
                    );
                    collected.push(...(detail?.musicList ?? []));
                } catch {
                    // 单个榜单失败不影响整体
                }
            }
        } catch {
            // 单个插件失败不影响整体
        }
    }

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

// Banner 顶部 3 首歌与「每日惊喜」页共用同一份列表，进入页面不会换
let bannerSongsCache: IMusic.IMusicItem[] | null = null;

/** 拉取（带会话缓存）并返回前 n 首用于 Banner 展示 */
export async function fetchBannerSongs(
    n = 3,
): Promise<IMusic.IMusicItem[]> {
    if (!bannerSongsCache) {
        bannerSongsCache = await fetchSurpriseSongs(30);
    }
    return bannerSongsCache.slice(0, n);
}
