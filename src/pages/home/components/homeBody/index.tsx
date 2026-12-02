import React, { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { useBreakpoint } from "@/hooks/useOrientation";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";
import rpx from "@/utils/rpx";
import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";

import Banner from "./banner";
import SectionHeader from "./sectionHeader";
import { CardRail, SheetCard } from "./cardRail";
import FeaturedRanks, { isFeaturedRankTitle } from "./featuredRanks";
import { useConceptPalette } from "@/constants/conceptTokens";
import { CACHE_TTL, isFresh, readEnvelope } from "@/utils/queryCache";
import {
    getDiscoverCacheKey,
    getMemoryCache,
    writeDiscoverCache,
    useDiscoverDataVersion,
} from "@/utils/discoverPrefetch";
import {
    mapWithConcurrency,
    withTimeout,
    withTimeoutKeepFetching,
} from "@/utils/asyncUtils";
import { resolveTopListCover } from "@/utils/topListCover";
import { errorLog } from "@/utils/log";
import Text from "@/components/base/appText";

/** 单个插件请求的超时上限，防止 hang 住导致刷新永不结束 */
const REQ_TIMEOUT = 6000;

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
    const refreshingRef = useRef(false);
    const pendingRef = useRef(0);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearRefreshTimer = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
    };

    // 统一的「结束转圈」出口：清空计数、定时器与状态，避免散落多处不一致
    const stopRefreshing = useCallback(() => {
        clearRefreshTimer();
        pendingRef.current = 0;
        refreshingRef.current = false;
        setRefreshing(false);
    }, []);

    const onSectionDone = useCallback(() => {
        pendingRef.current = Math.max(0, pendingRef.current - 1);
        if (pendingRef.current === 0) {
            stopRefreshing();
        }
    }, [stopRefreshing]);

    const onRefresh = useCallback(() => {
        if (refreshingRef.current) return;
        refreshingRef.current = true;
        pendingRef.current = SECTION_COUNT;
        setRefreshing(true);
        setRefreshToken(token => token + 1);
        // 兜底：单个插件请求已带 6s 超时；这里再留 12s 总闸门，
        // 即便某板块异常未回调，也一定会结束转圈，绝不出现「一直转」。
        clearRefreshTimer();
        timeoutRef.current = setTimeout(stopRefreshing, 12000);
    }, [stopRefreshing]);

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
type SheetsCacheData = {
    sheets: IMusic.IMusicSheetItemBase[];
    hash: string;
};

function SheetsSection({ refreshToken, onRefreshDone }: SectionRefreshProps) {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const onRefreshDoneRef = useRef(onRefreshDone);
    onRefreshDoneRef.current = onRefreshDone;
    const cacheKey = getDiscoverCacheKey("recommendSheets");
    // 首帧直接读内存快照（启动预热过），无快照再读磁盘——避免初始空白
    const [sheets, setSheets] = useState<IMusic.IMusicSheetItemBase[]>(
        () =>
            getMemoryCache<SheetsCacheData>(cacheKey)?.sheets ??
            readEnvelope<SheetsCacheData>(cacheKey)?.data?.sheets ??
            [],
    );
    const [pluginHash, setPluginHash] = useState<string | undefined>(
        () =>
            getMemoryCache<SheetsCacheData>(cacheKey)?.hash ??
            readEnvelope<SheetsCacheData>(cacheKey)?.data?.hash,
    );
    const [noPlugin, setNoPlugin] = useState(false);
    const dataVersion = useDiscoverDataVersion();

    // 后台刷新落地后自动重读缓存刷新 UI（无论前台请求是否已结束）
    useEffect(() => {
        if (dataVersion > 0) {
            const data =
                getMemoryCache<SheetsCacheData>(cacheKey) ??
                readEnvelope<SheetsCacheData>(cacheKey)?.data;
            if (data?.sheets?.length) {
                setSheets(data.sheets);
                setPluginHash(data.hash);
            }
        }
    }, [dataVersion, cacheKey]);

    useEffect(() => {
        let alive = true;
        const notify = refreshToken > 0;
        const finish = () => {
            if (alive && notify) onRefreshDoneRef.current?.();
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

        const env = readEnvelope<SheetsCacheData>(cacheKey);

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
            // 前台限时结束转圈；请求本身在后台继续跑完并落地缓存（不因超时中断）
            await withTimeoutKeepFetching(
                Promise.resolve(
                    plugins[0].methods?.getRecommendSheetsByTag?.(
                        { title: "", id: "" },
                        1,
                    ),
                ).catch(() => null),
                REQ_TIMEOUT,
                null,
                res => {
                    if (res?.data?.length) {
                        const data = {
                            sheets: res.data.slice(0, 8),
                            hash: plugins[0].hash,
                        } as SheetsCacheData;
                        // 后台落地：写缓存 + 通知页面刷新（不依赖 alive）
                        writeDiscoverCache(cacheKey, data);
                        if (alive) {
                            setPluginHash(data.hash);
                            setSheets(data.sheets);
                        }
                    }
                },
            );
            finish();
        })();
        return () => {
            alive = false;
        };
    }, [refreshToken, cacheKey]);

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

/**
 * 卡片区展示专用：剔除已在下方单独成块的一路狂飙/今日尝鲜/大家都在听，
 * 再从剩余榜单里取前 6 展示。只作用于「展示」，不写入缓存、不影响 allRanks——
 * 后者需保留完整榜单列表，否则 FeaturedRanks 无法再匹配到这三个榜。
 * 过滤规则与次级模块完全共用，保证「外面展示哪个榜、卡片区就剔除哪个榜」。
 */
function withoutFeatured(list: TopListEntry[]): TopListEntry[] {
    return list
        .filter(entry => !isFeaturedRankTitle(entry.item?.title))
        .slice(0, 6);
}

/** 板块二：音乐排行 · 独属于你 */
function TopListSection({ refreshToken, onRefreshDone }: SectionRefreshProps) {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const onRefreshDoneRef = useRef(onRefreshDone);
    onRefreshDoneRef.current = onRefreshDone;
    const cacheKey = getDiscoverCacheKey("topList");
    // 首帧读内存快照/磁盘缓存，避免启动空白
    const [items, setItems] = useState<TopListEntry[]>(() =>
        withoutFeatured(
            getMemoryCache<TopListEntry[]>(cacheKey) ??
                readEnvelope<TopListEntry[]>(cacheKey)?.data ??
                [],
        ),
    );
    const [noPlugin, setNoPlugin] = useState(false);
    const dataVersion = useDiscoverDataVersion();
    // 完整榜单列表（不限前 6），供「一路狂飙/今日尝鲜/大家都在听」匹配
    const [allRanks, setAllRanks] = useState<TopListEntry[]>([]);

    // 后台刷新落地后自动重读缓存刷新 UI
    useEffect(() => {
        if (dataVersion > 0) {
            const data =
                getMemoryCache<TopListEntry[]>(cacheKey) ??
                readEnvelope<TopListEntry[]>(cacheKey)?.data;
            if (data?.length) {
                setItems(withoutFeatured(data));
                setAllRanks(data);
            }
        }
    }, [dataVersion, cacheKey]);

    useEffect(() => {
        let alive = true;
        const notify = refreshToken > 0;
        const finish = () => {
            if (alive && notify) onRefreshDoneRef.current?.();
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

        const env = readEnvelope<TopListEntry[]>(cacheKey);

        // 命中缓存先秒出（展示过滤三类榜，allRanks 保留完整）
        if (env?.data?.length) {
            setItems(withoutFeatured(env.data));
            setAllRanks(env.data);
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
            // 依次尝试各插件，取到榜单即止（每个请求带超时，封面解析限制并发）
            let done = false;
            for (const plugin of plugins) {
                try {
                    const groups = await withTimeout(
                        Promise.resolve(plugin.methods?.getTopLists?.()),
                        REQ_TIMEOUT,
                        null,
                    );
                    const flat = (groups ?? []).flatMap(g => g?.data ?? []);
                    if (alive && flat.length) {
                        done = true;
                        // 完整榜单（可能几十个）都保留：写入缓存 + allRanks，
                        // 既保证三个次级模块（飙升/新歌/热歌）可匹配，也让它们秒开；
                        // 卡片区展示时再由 withoutFeatured 过滤掉这三个并取前 6。
                        const all: TopListEntry[] = flat.map(item => ({
                            item,
                            hash: plugin.hash,
                            cover: item.coverImg ?? item.artwork,
                        }));
                        setItems(withoutFeatured(all));
                        writeDiscoverCache(cacheKey, all);
                        setAllRanks(all);
                        // 立即结束本板块转圈；封面解析完全放到后台静默进行。
                        // 这是防"刷新卡住"的关键：前台只等一次 getTopLists，
                        // 每个榜单详情/封面请求都可能在真机上耗时数秒，若串行 await
                        // 会长时间占住刷新流程，表现为整个页面卡住。
                        finish();

                        // 后台补齐缺失/默认封面，完成后单独落地并通知页面
                        mapWithConcurrency(
                            all,
                            3,
                            async entry => ({
                                ...entry,
                                cover: await withTimeout(
                                    resolveTopListCover(plugin, entry.item),
                                    Math.min(REQ_TIMEOUT, 3000),
                                    entry.cover,
                                ),
                            }),
                        )
                            .then(resolved => {
                                if (alive) {
                                    setItems(withoutFeatured(resolved));
                                    writeDiscoverCache(cacheKey, resolved);
                                }
                            })
                            .catch(e =>
                                errorLog(
                                    "排行榜封面后台解析失败",
                                    `${plugin.hash} ${String(e)}`,
                                ),
                            );
                        break;
                    }
                } catch (e) {
                    // 该插件榜单拉取失败，换下一个；记录插件便于定位音源问题
                    errorLog("插件 getTopLists 失败", `${plugin.hash} ${String(e)}`);
                }
            }
            // 成功分支已提前 finish；这里只兜底所有插件都失败的情况
            if (!done) finish();
        })();
        return () => {
            alive = false;
        };
    }, [refreshToken, cacheKey]);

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
            {/* 三个次级榜单模块：一路狂飙 / 今日尝鲜 / 大家都在听 */}
            <FeaturedRanks ranks={allRanks} />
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
        // 宽屏下让内容列可靠居中（alignSelf 在 ScrollView 内不一定生效，
        // 用 alignItems 从父级约束，双保险）
        alignItems: "center",
    },
    inner: {
        width: "100%",
    },
    innerWide: {
        // 折叠展开 / 平板横屏上限制内容宽度并真正居中：
        // maxWidth 用固定 dp（rpx 以短边为基准会在横屏失真），
        // marginHorizontal:auto 比 alignSelf 在 ScrollView 里更可靠。
        maxWidth: MAX_CONTENT_WIDTH,
        width: "100%",
        alignSelf: "center",
        marginHorizontal: "auto",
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
