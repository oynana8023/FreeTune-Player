import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import AppBar from "@/components/base/appBar";
import ConceptBackground from "@/components/base/conceptBackground";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import { useConceptPalette } from "@/constants/conceptTokens";
import globalStyle from "@/constants/globalStyle";
import { formatListenDuration, usePlayStats } from "@/core/playStats";
import { extractGenres, extractKeywords } from "@/utils/tasteProfile";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";

/**
 * 音乐时光机 · 听歌统计
 *
 * 这里不是播放历史列表，而是对「你听了什么、听了多久、什么时候听、喜欢什么」的归纳：
 * - 时段分布来自 playStats.hourCounts（每次播放按本地小时累加）
 * - 关键词 / 风格从已记录歌曲的标题与歌手名推导，不作云端分析、不上传任何数据
 */
const TIME_BUCKETS = [
    { label: "凌晨", from: 0, to: 5 },
    { label: "清晨", from: 6, to: 8 },
    { label: "上午", from: 9, to: 11 },
    { label: "午间", from: 12, to: 13 },
    { label: "下午", from: 14, to: 17 },
    { label: "夜晚", from: 18, to: 23 },
];

export default function MusicTimeline() {
    const palette = useConceptPalette();
    const stats = usePlayStats();
    const [rankTab, setRankTab] = useState<0 | 1>(0);

    const bucketData = useMemo(
        () =>
            TIME_BUCKETS.map(bucket => ({
                label: bucket.label,
                count: stats.hourCounts
                    .slice(bucket.from, bucket.to + 1)
                    .reduce((sum, n) => sum + n, 0),
            })),
        [stats.hourCounts],
    );
    const maxBucket = Math.max(1, ...bucketData.map(item => item.count));
    const favoriteBucket = bucketData.reduce(
        (best, item) => (item.count > best.count ? item : best),
        bucketData[0],
    );
    const keywords = useMemo(() => extractKeywords(stats.entries), [stats.entries]);
    const genres = useMemo(() => extractGenres(stats.entries), [stats.entries]);
    const rankList = useMemo(() => {
        const list = [...stats.entries];
        return rankTab === 0
            ? list.sort((a, b) => b.playCount - a.playCount).slice(0, 5)
            : list.sort((a, b) => b.listenMs - a.listenMs).slice(0, 5);
    }, [stats.entries, rankTab]);

    const card = {
        backgroundColor: palette.surfaceGlass,
        borderColor: palette.divider,
    } as const;

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <StatusBar />
            <AppBar withStatusBar>音乐时光机</AppBar>
            <ScrollView
                style={styles.flex1}
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}>
                <Text style={[styles.heroTitle, { color: palette.text }]}>
                    音乐时光机
                </Text>
                <Text style={[styles.heroSub, { color: palette.textSecondary }]}>
                    这些数字，是你听过的每一天
                </Text>

                {/* 数据总览 */}
                <View style={[styles.card, styles.firstCard, card]}>
                    <View style={styles.statGrid}>
                        <View style={styles.statBlock}>
                            <Text style={[styles.statValue, { color: palette.accent }]}>
                                {formatListenDuration(stats.totalListenMs)}
                            </Text>
                            <Text style={[styles.statLabel, { color: palette.textTertiary }]}>
                                累计收听
                            </Text>
                        </View>
                        <View style={styles.statBlock}>
                            <Text style={[styles.statValue, { color: palette.text }]}>
                                {`${stats.totalPlayCount}`}
                            </Text>
                            <Text style={[styles.statLabel, { color: palette.textTertiary }]}>
                                播放次数
                            </Text>
                        </View>
                        <View style={styles.statBlock}>
                            <Text style={[styles.statValue, { color: palette.text }]}>
                                {`${stats.entries.length}`}
                            </Text>
                            <Text style={[styles.statLabel, { color: palette.textTertiary }]}>
                                听过的歌
                            </Text>
                        </View>
                    </View>
                </View>

                {/* 时段分布 */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: palette.text }]}>
                            听歌时间
                        </Text>
                        <Text style={[styles.sectionHint, { color: palette.accent }]}>
                            {favoriteBucket.count
                                ? `最爱在${favoriteBucket.label}听`
                                : "等你慢慢积累"}
                        </Text>
                    </View>
                    <View style={[styles.card, card]}>
                        <View style={styles.bucketRow}>
                            {bucketData.map(item => (
                                <View key={item.label} style={styles.bucketItem}>
                                    <Text
                                        style={[
                                            styles.bucketCount,
                                            { color: palette.textTertiary },
                                        ]}>
                                        {item.count || ""}
                                    </Text>
                                    <View
                                        style={[
                                            styles.bucketBarTrack,
                                            { backgroundColor: palette.surfaceMuted },
                                        ]}>
                                        <View
                                            style={[
                                                styles.bucketBar,
                                                {
                                                    height: rpx(
                                                        Math.max(
                                                            8,
                                                            Math.round(
                                                                (item.count / maxBucket) * 150,
                                                            ),
                                                        ),
                                                    ),
                                                    backgroundColor:
                                                        item.label === favoriteBucket.label &&
                                                        item.count
                                                            ? palette.accent
                                                            : palette.accentSoft,
                                                },
                                            ]}
                                        />
                                    </View>
                                    <Text
                                        style={[
                                            styles.bucketLabel,
                                            { color: palette.textSecondary },
                                        ]}>
                                        {item.label}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    </View>
                </View>

                {/* 单曲排行 */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: palette.text }]}>
                            单曲排行
                        </Text>
                        <View style={styles.tabRow}>
                            <Text
                                onPress={() => setRankTab(0)}
                                style={[
                                    styles.tab,
                                    {
                                        color:
                                            rankTab === 0
                                                ? palette.accent
                                                : palette.textTertiary,
                                    },
                                ]}>
                                按次数
                            </Text>
                            <Text
                                onPress={() => setRankTab(1)}
                                style={[
                                    styles.tab,
                                    {
                                        color:
                                            rankTab === 1
                                                ? palette.accent
                                                : palette.textTertiary,
                                    },
                                ]}>
                                按时长
                            </Text>
                        </View>
                    </View>
                    <View style={[styles.card, card]}>
                        {rankList.length ? (
                            rankList.map((entry, index) => (
                                <View key={entry.key} style={styles.rankRow}>
                                    <Text
                                        style={[
                                            styles.rankIndex,
                                            {
                                                color:
                                                    index < 3
                                                        ? palette.accent
                                                        : palette.textTertiary,
                                            },
                                        ]}>
                                        {index + 1}
                                    </Text>
                                    <View style={styles.rankInfo}>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.rankTitle,
                                                { color: palette.text },
                                            ]}>
                                            {entry.title}
                                        </Text>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.rankArtist,
                                                { color: palette.textSecondary },
                                            ]}>
                                            {entry.artist ?? "未知歌手"}
                                        </Text>
                                    </View>
                                    <Text
                                        style={[
                                            styles.rankValue,
                                            { color: palette.textTertiary },
                                        ]}>
                                        {rankTab === 0
                                            ? `${entry.playCount} 次`
                                            : formatListenDuration(entry.listenMs)}
                                    </Text>
                                </View>
                            ))
                        ) : (
                            <Text
                                style={[
                                    styles.emptyTip,
                                    { color: palette.textTertiary },
                                ]}>
                                听几首歌，这里就会生成你的排行榜
                            </Text>
                        )}
                    </View>
                </View>

                {/* 关键词与风格 */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: palette.text }]}>
                            你的音乐口味
                        </Text>
                    </View>
                    <View style={[styles.card, card]}>
                        <Text style={[styles.tagCaption, { color: palette.textSecondary }]}>
                            关键词
                        </Text>
                        <View style={styles.tagWrap}>
                            {keywords.length ? (
                                keywords.map(word => (
                                    <View
                                        key={word}
                                        style={[
                                            styles.tag,
                                            { backgroundColor: palette.accentSoft },
                                        ]}>
                                        <Text
                                            style={[
                                                styles.tagText,
                                                { color: palette.accent },
                                            ]}>
                                            {word}
                                        </Text>
                                    </View>
                                ))
                            ) : (
                                <Text
                                    style={[
                                        styles.emptyTip,
                                        { color: palette.textTertiary },
                                    ]}>
                                    多听几首，就能看出你的关键词
                                </Text>
                            )}
                        </View>
                        <Text
                            style={[
                                styles.tagCaption,
                                styles.tagCaptionGap,
                                { color: palette.textSecondary },
                            ]}>
                            风格偏好
                        </Text>
                        <View style={styles.tagWrap}>
                            {genres.length ? (
                                genres.map(genre => (
                                    <View
                                        key={genre.name}
                                        style={[
                                            styles.tag,
                                            {
                                                backgroundColor: palette.accentSoft,
                                                borderWidth: StyleSheet.hairlineWidth,
                                                borderColor: palette.divider,
                                            },
                                        ]}>
                                        <Text
                                            style={[
                                                styles.tagText,
                                                { color: palette.accent },
                                            ]}>
                                            {genre.name}
                                        </Text>
                                    </View>
                                ))
                            ) : (
                                <Text
                                    style={[
                                        styles.emptyTip,
                                        { color: palette.textTertiary },
                                    ]}>
                                    继续听歌，慢慢认识你的口味
                                </Text>
                            )}
                        </View>
                        <Text
                            style={[
                                styles.disclaimer,
                                { color: palette.textTertiary },
                            ]}>
                            关键词与风格仅根据你的本地歌名、歌手名归纳，不会上传
                        </Text>
                    </View>
                </View>
            </ScrollView>
        </VerticalSafeAreaView>
    );
}

const styles = StyleSheet.create({
    flex1: {
        flex: 1,
    },
    content: {
        paddingHorizontal: rpx(32),
        paddingTop: rpx(16),
        paddingBottom: rpx(64),
    },
    heroTitle: {
        fontSize: rpx(64),
        fontWeight: "800",
        letterSpacing: rpx(2),
    },
    heroSub: {
        fontSize: rpx(24),
        marginTop: rpx(8),
        marginBottom: rpx(28),
    },
    card: {
        borderRadius: rpx(28),
        borderWidth: StyleSheet.hairlineWidth,
        padding: rpx(24),
    },
    firstCard: {
        marginBottom: rpx(8),
    },
    statGrid: {
        flexDirection: "row",
    },
    statBlock: {
        flex: 1,
    },
    statValue: {
        fontSize: rpx(34),
        fontWeight: "700",
    },
    statLabel: {
        fontSize: rpx(22),
        marginTop: rpx(8),
    },
    section: {
        marginTop: rpx(32),
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: rpx(16),
    },
    sectionTitle: {
        fontSize: rpx(32),
        fontWeight: "700",
    },
    sectionHint: {
        fontSize: rpx(22),
    },
    bucketRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
    },
    bucketItem: {
        flex: 1,
        alignItems: "center",
    },
    bucketCount: {
        fontSize: rpx(18),
        height: rpx(26),
    },
    bucketBarTrack: {
        width: rpx(34),
        borderRadius: rpx(17),
        alignItems: "center",
        justifyContent: "flex-end",
        overflow: "hidden",
    },
    bucketBar: {
        width: rpx(34),
        borderRadius: rpx(17),
    },
    bucketLabel: {
        fontSize: rpx(20),
        marginTop: rpx(10),
    },
    tabRow: {
        flexDirection: "row",
    },
    tab: {
        fontSize: rpx(24),
        marginLeft: rpx(20),
    },
    rankRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(18),
    },
    rankIndex: {
        width: rpx(40),
        fontSize: rpx(28),
        fontWeight: "700",
    },
    rankInfo: {
        flex: 1,
    },
    rankTitle: {
        fontSize: rpx(26),
    },
    rankArtist: {
        fontSize: rpx(20),
        marginTop: rpx(4),
    },
    rankValue: {
        fontSize: rpx(22),
        marginLeft: rpx(12),
    },
    tagCaption: {
        fontSize: rpx(22),
        fontWeight: "600",
    },
    tagCaptionGap: {
        marginTop: rpx(24),
    },
    tagWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: rpx(14),
    },
    tag: {
        paddingHorizontal: rpx(18),
        paddingVertical: rpx(10),
        borderRadius: rpx(20),
        marginRight: rpx(12),
        marginBottom: rpx(12),
    },
    tagText: {
        fontSize: rpx(22),
    },
    disclaimer: {
        fontSize: rpx(18),
        marginTop: rpx(12),
        lineHeight: rpx(28),
    },
    emptyTip: {
        fontSize: rpx(22),
        lineHeight: rpx(34),
    },
});
