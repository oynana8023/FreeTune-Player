import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { ImgAsset } from "@/constants/assetsConst";
import MusicSheet, { useFavorite } from "@/core/musicSheet";
import PluginManager from "@/core/pluginManager";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import { useConceptPalette } from "@/constants/conceptTokens";
import { withTimeout, mapWithConcurrency } from "@/utils/asyncUtils";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";

/**
 * 首页「排行榜」下的三个次级模块（每日更新的经典榜单，外显时尚名）：
 *   一路狂飙 ← 飙升榜 / 今日尝鲜 ← 新歌榜 / 大家都在听 ← 热歌榜
 *
 * 数据取自音源返回的榜单列表，按榜单标题关键词智能匹配；每个榜单调
 * getTopListDetail 第一页取前 8 首，以「封面在前、歌名歌手在后」的列表
 * 形式竖排展示。外层只显示时尚名，不标注原榜名、不加表情图标；
 * 点「完整榜单」仍把原始榜单项传给详情页，因此详情页标示的是原榜单名。
 *
 * 请求独立静默进行、带超时保护，不参与首页下拉刷新计数，避免拖慢首屏。
 */

interface FeaturedEntry {
    /** 对外显示的时尚名 */
    alias: string;
    /** 匹配到的榜单关键词（用于从榜单列表里找） */
    keywords: string[];
    /** 时尚主题色 */
    color: string;
}

const FEATURED: FeaturedEntry[] = [
    {
        alias: "一路狂飙",
        keywords: ["飙升", "上升", "trending", "飙升榜"],
        color: "#C0392B",
    },
    {
        alias: "今日尝鲜",
        keywords: ["新歌", "最新", "新歌榜", "new"],
        color: "#2E8B57",
    },
    {
        alias: "大家都在听",
        keywords: ["热歌", "热门", "热歌榜", "hot"],
        color: "#7E57C2",
    },
];

/**
 * 关键词与榜单标题的匹配规则（isFeaturedRankTitle 与 matchRank 共用，
 * 保证「下方展示哪个榜、卡片区就剔除哪个榜」严格一致）。
 *
 * - 中文关键词（含中文字符/完整榜名）用子串匹配；
 * - 纯英文短词（new/hot/trending）用词边界匹配，避免误伤：
 *   "Newsweek"、"Hot Shot" 不该被当作新歌榜/热歌榜，旧实现 includes("new")
 *   会把这类合法榜单全部过滤掉，造成卡片区空、看起来像「一直加载中」。
 */
function keywordMatches(title: string, keyword: string): boolean {
    const lower = title.toLowerCase();
    const kw = keyword.toLowerCase();
    if (/[\u4e00-\u9fa5]/.test(kw)) {
        return lower.includes(kw);
    }
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`).test(lower);
}

/**
 * 判断某个榜单是否属于已在下方单独展示的三个次级模块之一。
 * 供首页排行榜卡片区调用：这三个榜已在外部单独成块，卡片区不再重复展示，
 * 只在「全部榜单」页里保留入口。匹配规则与 matchRank 完全一致。
 */
export function isFeaturedRankTitle(title?: string): boolean {
    if (!title) return false;
    return FEATURED.some(feature =>
        feature.keywords.some(k => keywordMatches(title, k)),
    );
}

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
    return ranks.find(entry =>
        keywords.some(k => keywordMatches(entry.item?.title ?? "", k)),
    );
}

const REQ_TIMEOUT = 6000;
const SONGS_LIMIT = 8;

interface ModuleState {
    songs: IMusic.IMusicItem[];
    loading: boolean;
}

/**
 * 单曲行：无白底框，直接融入页面底色，仅用一条极淡分割线与下一首隔开；
 * 右侧提供「喜欢」与「更多操作」两个入口，复用 App 内既有的收藏与操作面板。
 */
function FeaturedSongRow({
    song,
    allSongs,
}: {
    song: IMusic.IMusicItem;
    allSongs: IMusic.IMusicItem[];
}) {
    const palette = useConceptPalette();
    const isFavorite = useFavorite(song);

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${song.title}，${song.artist ?? "未知歌手"}`}
            onPress={() =>
                TrackPlayer.playWithReplacePlayList(song, allSongs)
            }
            style={({ pressed }) => [
                styles.songRow,
                { backgroundColor: pressed ? palette.accentSoft : "transparent" },
            ]}>
            <FastImage
                style={styles.cover}
                source={song.artwork}
                placeholderSource={ImgAsset.albumDefault}
            />
            <View style={styles.songInfo}>
                <Text
                    numberOfLines={1}
                    style={[styles.songTitle, { color: palette.text }]}>
                    {song.title}
                </Text>
                <Text
                    numberOfLines={1}
                    style={[
                        styles.songArtist,
                        { color: palette.textTertiary },
                    ]}>
                    {song.artist ?? "未知歌手"}
                </Text>
            </View>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={isFavorite ? "取消喜欢" : "喜欢"}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                onPress={() => {
                    if (isFavorite) {
                        MusicSheet.removeMusic(MusicSheet.defaultSheet.id, song);
                    } else {
                        MusicSheet.addMusic(MusicSheet.defaultSheet.id, song);
                    }
                }}
                style={styles.songAction}>
                <Icon
                    name={isFavorite ? "heart" : "heart-outline"}
                    size={rpx(38)}
                    color={isFavorite ? "#E0455A" : palette.textSecondary}
                />
            </Pressable>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="更多操作"
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                onPress={() => showPanel("MusicItemOptions", { musicItem: song })}
                style={styles.songAction}>
                <Icon
                    name="ellipsis-vertical"
                    size={rpx(38)}
                    color={palette.textSecondary}
                />
            </Pressable>
        </Pressable>
    );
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
            if (!rank)
                return {
                    alias: feature.alias,
                    songs: [] as IMusic.IMusicItem[],
                };
            try {
                const result = await withTimeout(
                    Promise.resolve(
                        PluginManager.getByHash(
                            rank.hash,
                        )?.methods?.getTopListDetail?.(rank.item, 1),
                    ),
                    REQ_TIMEOUT,
                    null,
                );
                return {
                    alias: feature.alias,
                    songs: (result?.musicList ?? []).slice(0, SONGS_LIMIT),
                };
            } catch {
                return {
                    alias: feature.alias,
                    songs: [] as IMusic.IMusicItem[],
                };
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
                                <Text
                                    style={[
                                        styles.alias,
                                        { color: feature.color },
                                    ]}>
                                    {feature.alias}
                                </Text>
                                <View
                                    style={[
                                        styles.dailyTag,
                                        { backgroundColor: palette.accentSoft },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.dailyTagText,
                                            { color: palette.accent },
                                        ]}>
                                        每日更新
                                    </Text>
                                </View>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`查看${
                                    rank?.item?.title ?? "完整榜单"
                                }`}
                                onPress={() =>
                                    rank &&
                                    navigate(ROUTE_PATH.TOP_LIST_DETAIL, {
                                        pluginHash: rank.hash,
                                        topList: rank.item,
                                    })
                                }
                                style={({ pressed }) => [
                                    styles.more,
                                    {
                                        borderColor: palette.divider,
                                        opacity: pressed ? 0.6 : 1,
                                    },
                                ]}>
                                <Text
                                    style={[
                                        styles.moreText,
                                        { color: palette.textSecondary },
                                    ]}>
                                    完整榜单 ›
                                </Text>
                            </Pressable>
                        </View>
                        {state.songs.length ? (
                            <View style={styles.list}>
                                {state.songs.map((song, index) => (
                                    <FeaturedSongRow
                                        key={`${song.platform}-${song.id}-${index}`}
                                        song={song}
                                        allSongs={state.songs}
                                    />
                                ))}
                            </View>
                        ) : (
                            <View style={styles.loadingRow}>
                                <Text
                                    style={[
                                        styles.loadingText,
                                        { color: palette.textTertiary },
                                    ]}>
                                    {state.loading
                                        ? "正在挑选好歌…"
                                        : "暂无歌曲"}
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
        marginBottom: rpx(16),
    },
    titleGroup: {
        flexDirection: "row",
        alignItems: "center",
        flexShrink: 1,
    },
    alias: {
        fontSize: rpx(42),
        fontWeight: "800",
        letterSpacing: rpx(1),
        lineHeight: rpx(54),
    },
    dailyTag: {
        marginLeft: rpx(14),
        paddingHorizontal: rpx(14),
        paddingVertical: rpx(5),
        borderRadius: rpx(20),
    },
    dailyTagText: {
        fontSize: rpx(18),
        fontWeight: "600",
    },
    more: {
        flexShrink: 0,
        paddingHorizontal: rpx(18),
        paddingVertical: rpx(9),
        borderRadius: rpx(22),
        borderWidth: StyleSheet.hairlineWidth,
    },
    moreText: {
        fontSize: rpx(21),
        fontWeight: "600",
    },
    list: {
        paddingHorizontal: rpx(32),
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: rpx(112),
        paddingVertical: rpx(12),
        paddingHorizontal: rpx(8),
        borderRadius: rpx(14),
    },
    cover: {
        width: rpx(92),
        height: rpx(92),
        borderRadius: rpx(12),
        marginRight: rpx(18),
    },
    songInfo: {
        flex: 1,
        justifyContent: "center",
        overflow: "hidden",
    },
    songTitle: {
        fontSize: rpx(27),
        fontWeight: "700",
        lineHeight: rpx(38),
    },
    songArtist: {
        fontSize: rpx(21),
        lineHeight: rpx(32),
        marginTop: rpx(2),
    },
    songAction: {
        width: rpx(60),
        height: rpx(60),
        alignItems: "center",
        justifyContent: "center",
        marginLeft: rpx(2),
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
