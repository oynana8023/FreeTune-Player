import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { useBreakpoint } from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";
import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";

import Banner from "./banner";
import SectionHeader from "./sectionHeader";
import { CardRail, SheetCard } from "./cardRail";
import { useConceptPalette } from "@/constants/conceptTokens";
import {
    CACHE_TTL,
    isFresh,
    readEnvelope,
    writeCache,
} from "@/utils/queryCache";
import { resolveTopListCover } from "@/utils/topListCover";

/** 下拉刷新需要等待的板块数量（Banner / 推荐歌单 / 排行榜） */
const SECTION_COUNT = 3;

type SectionRefreshProps = {
    /** 递增令牌，变化时强制该板块重新拉数据 */
    refreshToken: number;
    /** 该板块本轮刷新结束（含失败）后回调 */
    onRefreshDone?: () => void;
};

/**
 * 首页主体（发现页）
 *
 * 结构：Banner（内含随机歌曲推荐，点击进「每日惊喜」）→
 * 宝藏歌单·为你推荐（横向歌单卡，右上「全部」进推荐歌单页）→
 * 音乐排行·独属于你（横向榜单卡，与歌单排版对齐，封面优先榜单 logo、
 * 缺失/默认图时回退榜单第一首歌封面；右上「全部」进排行榜页）。
 *
 * 启动：各板块先读上次缓存秒出，再按新鲜度决定是否后台静默刷新，
 * 避免冷启动时全屏等待网络。
 * 下拉刷新：三个板块同时强制拉取新数据并覆盖缓存。
 */
export default function HomeBody() {
    const breakpoint = useBreakpoint();
    const isWide = breakpoint !== "compact";
    const palette = useConceptPalette();

    const [refreshToken, setRefreshToken] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const pendingRef = useRef(0);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearRefreshTimer = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
    };

    const onSectionDone = useCallback(() => {
        pendingRef.current = Math.max(0, pendingRef.current - 1);
        if (pendingRef.current === 0) {
            clearRefreshTimer();
            setRefreshing(false);
        }
    }, []);

    const onRefresh = useCallback(() => {
        if (refreshing) return;
        pendingRef.current = SECTION_COUNT;
        setRefreshing(true);
        setRefreshToken(token => token + 1);
        // 兜底：若某板块异常未完成，8s 后强制结束转圈
        clearRefreshTimer();
        timeoutRef.current = setTimeout(() => {
            pendingRef.current = 0;
            setRefreshing(false);
            timeoutRef.current = null;
        }, 8000);
    }, [refreshing]);

    useEffect(() => () => clearRefreshTimer(), []);

    return (
        <ScrollView
            style={styles.flex1}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    colors={[palette.accent]}
                    tintColor={palette.accent}
                    title="正在刷新音乐数据…"
                    titleColor={palette.textSecondary}
                />
            }
            contentContainerStyle={styles.scrollContent}>
            <View style={[styles.inner, isWide ? styles.innerWide : null]}>
                <Banner
                    refreshToken={refreshToken}
                    onRefreshDone={onSectionDone}
                />
                <SheetsSection
                    refreshToken={refreshToken}
                    onRefreshDone={onSectionDone}
                />
                <TopListSection
                    refreshToken={refreshToken}
                    onRefreshDone={onSectionDone}
                />
            </View>
        </ScrollView>
    );
}

/** 板块一：宝藏歌单 · 为你推荐 */
function SheetsSection({ refreshToken, onRefreshDone }: SectionRefreshProps) {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const [sheets, setSheets] = useState<IMusic.IMusicSheetItemBase[]>([]);
    const [pluginHash, setPluginHash] = useState<string | undefined>();
    const [noPlugin, setNoPlugin] = useState(false);

    useEffect(() => {
        let alive = true;
        const notify = refreshToken > 0;
        const finish = () => {
            if (alive && notify) onRefreshDone?.();
        };

        const plugins = PluginManager.getSortedPluginsWithAbility(
            "getRecommendSheetsByTag",
        );
        if (!plugins.length) {
            if (alive) setNoPlugin(true);
            finish();
            return () => {
                alive = false;
            };
        }
        setNoPlugin(false);

        // 缓存键带上插件指纹，插件变动后自动失效
        const cacheKey = `discover.recommendSheets.${plugins
            .map(p => p.hash)
            .sort()
            .join(",")}`;
        const env = readEnvelope<{
            sheets: IMusic.IMusicSheetItemBase[];
            hash: string;
        }>(cacheKey);

        // 命中缓存先秒出（无论是否强制刷新）
        if (env?.data?.sheets?.length) {
            setSheets(env.data.sheets);
            setPluginHash(env.data.hash);
        }
        // 非强制且缓存新鲜：不再请求
        if (
            refreshToken === 0 &&
            env?.data?.sheets?.length &&
            isFresh(env.ts, CACHE_TTL.DISCOVER)
        ) {
            finish();
            return () => {
                alive = false;
            };
        }

        (async () => {
            try {
                const res = await plugins[0].methods?.getRecommendSheetsByTag?.(
                    { title: "", id: "" },
                    1,
                );
                if (alive && res?.data?.length) {
                    const data = {
                        sheets: res.data.slice(0, 8),
                        hash: plugins[0].hash,
                    };
                    setPluginHash(data.hash);
                    setSheets(data.sheets);
                    writeCache(cacheKey, data);
                }
            } catch {
                // 插件失败则保留缓存/空态
            } finally {
                finish();
            }
        })();
        return () => {
            alive = false;
        };
    }, [refreshToken]);

    return (
        <View style={styles.section}>
            <View style={styles.sectionHeaderWrapper}>
                <SectionHeader
                    title="宝藏歌单 · 为你推荐"
                    actionText="全部 ›"
                    onAction={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
                />
            </View>
            {sheets.length ? (
                <CardRail>
                    {sheets.map(sheet => (
                        <SheetCard
                            key={`${sheet.platform}-${sheet.id}`}
                            title={sheet.title ?? "未命名歌单"}
                            cover={sheet.coverImg ?? sheet.artwork}
                            onPress={() =>
                                navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                    sheetInfo: sheet,
                                    pluginHash,
                                })
                            }
                        />
                    ))}
                </CardRail>
            ) : (
                <Text style={[styles.emptyTip, { color: palette.textTertiary }]}>
                    {noPlugin
                        ? "安装音乐源插件后，这里会展示推荐的歌单"
                        : "正在加载推荐歌单…"}
                </Text>
            )}
        </View>
    );
}

type TopListEntry = {
    item: IMusic.IMusicSheetItemBase;
    hash: string;
    /** 已解析好的封面（可能是榜单 logo，也可能是第一首歌的封面） */
    cover?: string;
};

/** 板块二：音乐排行 · 独属于你 */
function TopListSection({ refreshToken, onRefreshDone }: SectionRefreshProps) {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const [items, setItems] = useState<TopListEntry[]>([]);
    const [noPlugin, setNoPlugin] = useState(false);

    useEffect(() => {
        let alive = true;
        const notify = refreshToken > 0;
        const finish = () => {
            if (alive && notify) onRefreshDone?.();
        };

        const plugins =
            PluginManager.getSortedPluginsWithAbility("getTopLists");
        if (!plugins.length) {
            if (alive) setNoPlugin(true);
            finish();
            return () => {
                alive = false;
            };
        }
        setNoPlugin(false);

        const cacheKey = `discover.topList.${plugins
            .map(p => p.hash)
            .sort()
            .join(",")}`;
        const env = readEnvelope<TopListEntry[]>(cacheKey);

        // 命中缓存先秒出
        if (env?.data?.length) {
            setItems(env.data);
        }
        // 非强制且缓存新鲜：不再请求
        if (
            refreshToken === 0 &&
            env?.data?.length &&
            isFresh(env.ts, CACHE_TTL.DISCOVER)
        ) {
            finish();
            return () => {
                alive = false;
            };
        }

        (async () => {
            // 依次尝试各插件，取到榜单即止
            let done = false;
            for (const plugin of plugins) {
                try {
                    const groups = await plugin.methods?.getTopLists?.();
                    const flat = (groups ?? []).flatMap(g => g?.data ?? []);
                    if (alive && flat.length) {
                        done = true;
                        const boards = flat.slice(0, 8);
                        // 先用榜单自身封面秒出，再并发补齐缺失/默认封面
                        const basic: TopListEntry[] = boards.map(item => ({
                            item,
                            hash: plugin.hash,
                            cover: item.coverImg ?? item.artwork,
                        }));
                        setItems(basic);

                        const resolved: TopListEntry[] = await Promise.all(
                            basic.map(async entry => ({
                                ...entry,
                                cover: await resolveTopListCover(
                                    plugin,
                                    entry.item,
                                ),
                            })),
                        );
                        if (alive) {
                            setItems(resolved);
                            writeCache(cacheKey, resolved);
                        }
                        break;
                    }
                } catch {
                    // 换下一个插件
                }
            }
            if (!done) {
                // 全部插件失败也要结束本轮转圈
            }
            finish();
        })();
        return () => {
            alive = false;
        };
    }, [refreshToken]);

    return (
        <View style={styles.section}>
            <View style={styles.sectionHeaderWrapper}>
                <SectionHeader
                    title="音乐排行 · 独属于你"
                    actionText="全部 ›"
                    onAction={() => navigate(ROUTE_PATH.TOP_LIST)}
                />
            </View>
            {items.length ? (
                <CardRail>
                    {items.map(({ item, hash, cover }) => (
                        <SheetCard
                            key={`${hash}-${item.id}`}
                            title={item.title ?? "排行榜"}
                            cover={cover}
                            onPress={() =>
                                navigate(ROUTE_PATH.TOP_LIST_DETAIL, {
                                    pluginHash: hash,
                                    topList: item,
                                })
                            }
                        />
                    ))}
                </CardRail>
            ) : (
                <Text style={[styles.emptyTip, { color: palette.textTertiary }]}>
                    {noPlugin
                        ? "安装音乐源插件后，这里会展示热门排行榜"
                        : "正在加载排行榜…"}
                </Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    flex1: {
        flex: 1,
    },
    scrollContent: {
        // 底部留白交给 TabBar 之外的 MusicBar，这里只保留基础呼吸感
        paddingBottom: rpx(32),
    },
    inner: {
        width: "100%",
    },
    innerWide: {
        // 折叠展开 / 平板上避免内容横向拉得过散
        maxWidth: rpx(1160),
        alignSelf: "center",
    },
    section: {
        marginTop: rpx(36),
    },
    sectionHeaderWrapper: {
        paddingHorizontal: rpx(32),
    },
    emptyTip: {
        fontSize: rpx(24),
        lineHeight: rpx(36),
        paddingHorizontal: rpx(32),
    },
});
