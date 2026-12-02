import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import { useConceptPalette } from "@/constants/conceptTokens";
import { withTimeout, mapWithConcurrency } from "@/utils/asyncUtils";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";
import { CardRail, MusicCard } from "./cardRail";

/**
 * 首页「排行榜」下的三个次级模块（每日更新的经典榜单，外显时尚名）：
 *   一路狂飙 ← 飙升榜 / 今日尝鲜 ← 新歌榜 / 大家都在听 ← 热歌榜
 *
 * 数据取自音源返回的榜单列表，按榜单标题关键词智能匹配；每个榜单调
 * getTopListDetail 第一页取前 8 首，封面在前横滑展示。外层显示时尚名，
 * 点「完整榜单」仍把原始榜单项传给详情页，因此详情页标示的是原榜单名。
 *
 * 请求独立静默进行、带超时保护，不参与首页下拉刷新计数，避免拖慢首屏。
 */

interface FeaturedEntry {
    /** 对外显示的时尚名 */
    alias: string;
    /** 对外显示的图标（emoji，避免额外图标资源） */
    emoji: string;
    /** 匹配到的榜单关键词（用于从榜单列表里找） */
    keywords: string[];
    /** 时尚主题色 */
    color: string;
}

const FEATURED: FeaturedEntry[] = [
    {
        alias: "一路狂飙",
        emoji: "🔥",
        keywords: ["飙升", "上升", "trending", "飙升榜"],
        color: "#C0392B",
    },
    {
        alias: "今日尝鲜",
        emoji: "🌱",
        keywords: ["新歌", "最新", "新歌榜", "new"],
        color: "#2E8B57",
    },
    {
        alias: "大家都在听",
        emoji: "🎧",
        keywords: ["热歌", "热门", "热歌榜", "hot"],
        color: "#7E57C2",
    },
];

/** 排行榜条目（与 homeBody TopListEntry 同构，避免循环引用在此重声明） */
interface RankItem {
    item: IMusic.IMusicSheetItemBase;
    hash: string;
    cover?: string;
}

interface IProps {
    /** 排行榜板块已加载的榜单列表，用于匹配三个经典榜 */
    ranks: RankItem[];
}

/** 从榜单列表里按关键词匹配目标榜单（标题包含任一关键词即命中） */
function matchRank(
    ranks: RankItem[],
    keywords: string[],
): RankItem | undefined {
    const lower = keywords.map(k => k.toLowerCase());
    return (
        ranks.find(entry => {
            const title = (entry.item?.title ?? "").toLowerCase();
            return lower.some(k => title.includes(k));
        }) ??
        // 兜底：全名精确匹配（keywords 本身可能就是完整榜名）
        ranks.find(entry => {
            const title = entry.item?.title ?? "";
            return keywords.includes(title);
        })
    );
}

const REQ_TIMEOUT = 6000;
const SONGS_LIMIT = 8;

interface ModuleState {
    songs: IMusic.IMusicItem[];
    loading: boolean;
}

export default function FeaturedRanks({ ranks }: IProps) {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const [states, setStates] = useState<Record<string, ModuleState>>({});

    // 每个时尚名对应的榜单（只在 ranks 变化时计算）
    const matched = useMemo(
        () =>
            FEATURED.map(feature => ({
                feature,
                rank: matchRank(ranks, feature.keywords),
            })),
        [ranks],
    );

    // 对每个匹配到的榜单静默拉取前 8 首（并发 + 超时，不阻塞首屏）
    useEffect(() => {
        let alive = true;
        const targets = matched.filter(m => !!m.rank);
        if (!targets.length)
            return () => {
                alive = false;
            };

        // 先标记加载中
        setStates(prev => {
            const next = { ...prev };
            targets.forEach(({ feature }) => {
                next[feature.alias] = { songs: [], loading: true };
            });
            return next;
        });

        mapWithConcurrency(targets, 3, async ({ feature, rank }) => {
            if (!rank) return { alias: feature.alias, songs: [] as IMusic.IMusicItem[] };
            try {
                const result = await withTimeout(
                    Promise.resolve(
                        PluginManager.getByHash(rank.hash)?.methods?.getTopListDetail?.(
                            rank.item,
                            1,
                        ),
                    ),
                    REQ_TIMEOUT,
                    null,
                );
                return {
                    alias: feature.alias,
                    songs: (result?.musicList ?? []).slice(0, SONGS_LIMIT),
                };
            } catch {
                return { alias: feature.alias, songs: [] as IMusic.IMusicItem[] };
            }
        })
            .then(results => {
                if (!alive) return;
                setStates(prev => {
                    const next = { ...prev };
                    results.forEach(r => {
                        next[r.alias] = { songs: r.songs, loading: false };
                    });
                    return next;
                });
            })
            .catch(() => {
                if (!alive) return;
                setStates(prev => {
                    const next = { ...prev };
                    targets.forEach(({ feature }) => {
                        next[feature.alias] = { songs: [], loading: false };
                    });
                    return next;
                });
            });

        return () => {
            alive = false;
        };
    }, [matched]);

    const visible = matched.filter(m => !!m.rank);
    if (!visible.length) return null;

    return (
        <View style={styles.wrapper}>
            {visible.map(({ feature, rank }) => {
                const state = states[feature.alias] ?? {
                    songs: [],
                    loading: true,
                };
                return (
                    <View key={feature.alias} style={styles.module}>
                        <View style={styles.header}>
                            <View style={styles.titleGroup}>
                                <Text style={styles.emoji}>{feature.emoji}</Text>
                                <Text
                                    style={[
                                        styles.alias,
                                        { color: feature.color },
                                    ]}>
                                    {feature.alias}
                                </Text>
                                <Text
                                    style={[
                                        styles.originTag,
                                        {
                                            color: palette.textTertiary,
                                            backgroundColor: palette.surfaceMuted,
                                        },
                                    ]}>
                                    {rank?.item?.title ?? "排行榜"}
                                </Text>
                            </View>
                            <Text
                                accessibilityRole="button"
                                accessibilityLabel={`查看${rank?.item?.title ?? "完整榜单"}`}
                                onPress={() =>
                                    rank &&
                                    navigate(ROUTE_PATH.TOP_LIST_DETAIL, {
                                        pluginHash: rank.hash,
                                        topList: rank.item,
                                    })
                                }
                                style={[
                                    styles.more,
                                    { color: palette.textSecondary },
                                ]}>
                                完整榜单 ›
                            </Text>
                        </View>
                        {state.songs.length ? (
                            <CardRail>
                                {state.songs.map((song, index) => (
                                    <MusicCard
                                        key={`${song.platform}-${song.id}-${index}`}
                                        musicItem={song}
                                        onPress={() =>
                                            TrackPlayer.playWithReplacePlayList(
                                                song,
                                                state.songs,
                                            )
                                        }
                                    />
                                ))}
                            </CardRail>
                        ) : (
                            <View style={styles.loadingRow}>
                                <Text
                                    style={[
                                        styles.loadingText,
                                        { color: palette.textTertiary },
                                    ]}>
                                    {state.loading ? "正在挑选好歌…" : "暂无歌曲"}
                                </Text>
                            </View>
                        )}
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        marginTop: rpx(28),
    },
    module: {
        marginBottom: rpx(24),
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: rpx(32),
        marginBottom: rpx(12),
    },
    titleGroup: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
        marginRight: rpx(12),
    },
    emoji: {
        fontSize: rpx(26),
        marginRight: rpx(8),
    },
    alias: {
        fontSize: rpx(27),
        fontWeight: "800",
        marginRight: rpx(10),
    },
    originTag: {
        fontSize: rpx(17),
        fontWeight: "600",
        paddingHorizontal: rpx(10),
        paddingVertical: rpx(3),
        borderRadius: rpx(10),
        overflow: "hidden",
    },
    more: {
        fontSize: rpx(20),
        flexShrink: 0,
    },
    loadingRow: {
        height: rpx(120),
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: rpx(32),
    },
    loadingText: {
        fontSize: rpx(22),
    },
});
