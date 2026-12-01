import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import ConceptIconButton from "@/components/base/conceptIconButton";
import Icon, { IIconName } from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import { localMusicSheetId, musicHistorySheetId } from "@/constants/commonConst";
import LocalMusicSheet from "@/core/localMusicSheet";
import { useMusicHistory } from "@/core/musicHistory";
import MusicSheet, { useSheetsBase, useStarredSheets } from "@/core/musicSheet";
import { formatListenDuration, usePlayStats } from "@/core/playStats";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import rpx from "@/utils/rpx";
import Toast from "@/utils/toast";

/**
 * 「我的」页面（概念版结构）
 *
 * 对照原型：顶部标题 + 右上角圆形按钮（搜索 / 设置齿轮）、
 * 用户信息卡、四宫格入口（收藏 / 最近 / 本地 / 已购 -> 我们换成「我的喜欢 / 收藏歌单」）、
 * 听歌时光机（播放时长 + 播放排行）、我创建的歌单。
 *
 * 原型里有而我们没有的（赚钱、VIP、会员中心、已购、AI 作品、社区）一律不做。
 */
export default function Mine() {
    const palette = useConceptPalette();
    const navigate = useNavigate();

    const sheets = useSheetsBase();
    const starredSheets = useStarredSheets();
    const stats = usePlayStats();
    /** 本地音乐是独立模块维护的列表，不在 useSheetsBase 里 */
    const localMusicList = LocalMusicSheet.useMusicList();
    /** 最近播放走 musicHistory 的 atom，同样不是普通歌单 */
    const musicHistory = useMusicHistory();

    const favoriteSheet = sheets.find(it => it.id === MusicSheet.defaultSheet.id);
    const mySheets = sheets.filter(
        it =>
            it.id !== MusicSheet.defaultSheet.id &&
            it.id !== localMusicSheetId &&
            it.id !== musicHistorySheetId &&
            !it.platform,
    );

    const openSheet = (id?: string) => {
        if (id) {
            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, { id });
        }
    };

    const renderEntry = (
        icon: IIconName,
        label: string,
        count: number,
        onPress: () => void,
    ) => (
        <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={`${label}，${count}`}
            onPress={onPress}
            style={({ pressed }) => [
                styles.entry,
                {
                    backgroundColor: palette.surfaceGlass,
                    borderColor: palette.divider,
                    opacity: pressed ? 0.75 : 1,
                },
            ]}>
            <View
                style={[
                    styles.entryIcon,
                    { backgroundColor: palette.accentSoft },
                ]}>
                <Icon name={icon} size={rpx(38)} color={palette.accent} />
            </View>
            <View style={styles.entryTextWrapper}>
                <Text style={[styles.entryLabel, { color: palette.text }]}>
                    {label}
                </Text>
                <Text
                    style={[
                        styles.entryCount,
                        { color: palette.textTertiary },
                    ]}>
                    {count}
                </Text>
            </View>
        </Pressable>
    );

    return (
        <ScrollView
            style={styles.flex1}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}>
            {/* 顶部：标题 + 圆形操作按钮 */}
            <View style={styles.header}>
                <Text style={[styles.title, { color: palette.text }]}>我的</Text>
                <View style={styles.headerActions}>
                    <ConceptIconButton
                        name="magnifying-glass"
                        accessibilityLabel="搜索"
                        onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                    />
                    <ConceptIconButton
                        name="cog-8-tooth"
                        accessibilityLabel="设置"
                        style={styles.headerActionGap}
                        onPress={() =>
                            navigate(ROUTE_PATH.SETTING, { type: "basic" })
                        }
                    />
                </View>
            </View>

            {/* 用户卡 */}
            <View
                style={[
                    styles.profileCard,
                    {
                        backgroundColor: palette.surfaceGlass,
                        borderColor: palette.divider,
                    },
                ]}>
                <View
                    style={[
                        styles.avatar,
                        { backgroundColor: palette.accentSoft },
                    ]}>
                    <Icon name="user" size={rpx(56)} color={palette.accent} />
                </View>
                <View style={styles.profileInfo}>
                    <Text style={[styles.profileName, { color: palette.text }]}>
                        FreeTune
                    </Text>
                    <Text
                        style={[
                            styles.profileSub,
                            { color: palette.textSecondary },
                        ]}>
                        {`本地 ${localMusicList.length} 首 · 收藏歌单 ${
                            starredSheets.length
                        } 个`}
                    </Text>
                </View>
            </View>

            {/* 四宫格 */}
            <View style={styles.entryGrid}>
                {renderEntry(
                    "heart",
                    "我的喜欢",
                    favoriteSheet?.worksNum ?? 0,
                    () => openSheet(favoriteSheet?.id),
                )}
                {renderEntry(
                    "bookmark-square",
                    "收藏歌单",
                    starredSheets.length,
                    () => {
                        const first = starredSheets?.[0];
                        if (first) {
                            openSheet(first.id);
                        } else {
                            Toast.warn("还没有收藏歌单，在插件歌单页点收藏");
                        }
                    },
                )}
                {renderEntry(
                    "folder-music-outline",
                    "本地音乐",
                    localMusicList.length,
                    () => navigate(ROUTE_PATH.LOCAL),
                )}
                {renderEntry(
                    "clock-outline",
                    "最近播放",
                    musicHistory.length,
                    () => navigate(ROUTE_PATH.HISTORY),
                )}
            </View>

            {/* 听歌时光机 */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: palette.text }]}>
                        听歌时光机
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="查看播放历史"
                        onPress={() => navigate(ROUTE_PATH.HISTORY)}>
                        <Text
                            style={[
                                styles.sectionMore,
                                { color: palette.textTertiary },
                            ]}>
                            全部 ›
                        </Text>
                    </Pressable>
                </View>
                <View
                    style={[
                        styles.statCard,
                        {
                            backgroundColor: palette.surface,
                            shadowColor: palette.shadow,
                        },
                    ]}>
                    <View style={styles.statRow}>
                        <View style={styles.statBlock}>
                            <Text
                                style={[
                                    styles.statValue,
                                    { color: palette.text },
                                ]}>
                                {formatListenDuration(stats.totalListenMs)}
                            </Text>
                            <Text
                                style={[
                                    styles.statLabel,
                                    { color: palette.textTertiary },
                                ]}>
                                累计收听
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.statDivider,
                                { backgroundColor: palette.divider },
                            ]}
                        />
                        <View style={styles.statBlock}>
                            <Text
                                style={[
                                    styles.statValue,
                                    { color: palette.text },
                                ]}>
                                {`${stats.totalPlayCount} 次`}
                            </Text>
                            <Text
                                style={[
                                    styles.statLabel,
                                    { color: palette.textTertiary },
                                ]}>
                                累计播放
                            </Text>
                        </View>
                    </View>

                    {stats.entries.length ? (
                        stats.entries.slice(0, 3).map((entry, index) => (
                            <View key={entry.key} style={styles.rankRow}>
                                <Text
                                    style={[
                                        styles.rankIndex,
                                        {
                                            color:
                                                index === 0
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
                                            {
                                                color: palette.textSecondary,
                                            },
                                        ]}>
                                        {entry.artist ?? "未知歌手"}
                                    </Text>
                                </View>
                                <Text
                                    style={[
                                        styles.rankCount,
                                        { color: palette.textTertiary },
                                    ]}>
                                    {`${entry.playCount} 次`}
                                </Text>
                            </View>
                        ))
                    ) : (
                        <Text
                            style={[
                                styles.emptyTip,
                                { color: palette.textTertiary },
                            ]}>
                            还没有播放记录，听几首歌就有了
                        </Text>
                    )}
                </View>
            </View>

            {/* 我创建的歌单 */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: palette.text }]}>
                        {`我创建的歌单 ${mySheets.length}`}
                    </Text>
                </View>
                {mySheets.length ? (
                    mySheets.map(sheet => (
                        <Pressable
                            key={sheet.id}
                            accessibilityRole="button"
                            accessibilityLabel={sheet.title}
                            onPress={() => openSheet(sheet.id)}
                            style={({ pressed }) => [
                                styles.sheetRow,
                                {
                                    backgroundColor: palette.surfaceGlass,
                                    borderColor: palette.divider,
                                    opacity: pressed ? 0.75 : 1,
                                },
                            ]}>
                            <View
                                style={[
                                    styles.sheetIcon,
                                    { backgroundColor: palette.surfaceMuted },
                                ]}>
                                <Icon
                                    name="musical-note"
                                    size={rpx(32)}
                                    color={palette.accent}
                                />
                            </View>
                            <View style={styles.sheetInfo}>
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.sheetTitle,
                                        { color: palette.text },
                                    ]}>
                                    {sheet.title}
                                </Text>
                                <Text
                                    style={[
                                        styles.sheetCount,
                                        { color: palette.textTertiary },
                                    ]}>
                                    {`${sheet.worksNum ?? 0} 首`}
                                </Text>
                            </View>
                            <Icon
                                name="arrow-right-end-on-rectangle"
                                size={rpx(30)}
                                color={palette.textTertiary}
                            />
                        </Pressable>
                    ))
                ) : (
                    <Text
                        style={[
                            styles.emptyTip,
                            { color: palette.textTertiary },
                        ]}>
                        在首页「我创建的歌单」里新建或导入一个歌单
                    </Text>
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    flex1: {
        flex: 1,
    },
    content: {
        paddingHorizontal: rpx(32),
        paddingTop: rpx(16),
        paddingBottom: rpx(48),
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: rpx(24),
    },
    title: {
        fontSize: rpx(52),
        fontWeight: "700",
        letterSpacing: rpx(1),
    },
    headerActions: {
        flexDirection: "row",
    },
    headerActionGap: {
        marginLeft: rpx(16),
    },
    profileCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: rpx(24),
        borderRadius: rpx(28),
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: rpx(24),
    },
    avatar: {
        width: rpx(104),
        height: rpx(104),
        borderRadius: rpx(52),
        alignItems: "center",
        justifyContent: "center",
        marginRight: rpx(20),
    },
    profileInfo: {
        flex: 1,
    },
    profileName: {
        fontSize: rpx(38),
        fontWeight: "600",
    },
    profileSub: {
        fontSize: rpx(24),
        marginTop: rpx(8),
    },
    entryGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        marginBottom: rpx(8),
    },
    entry: {
        width: "48.6%",
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: rpx(22),
        paddingHorizontal: rpx(20),
        borderRadius: rpx(24),
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: rpx(16),
    },
    entryIcon: {
        width: rpx(72),
        height: rpx(72),
        borderRadius: rpx(20),
        alignItems: "center",
        justifyContent: "center",
        marginRight: rpx(16),
    },
    entryTextWrapper: {
        flex: 1,
    },
    entryLabel: {
        fontSize: rpx(28),
        fontWeight: "500",
    },
    entryCount: {
        fontSize: rpx(22),
        marginTop: rpx(4),
    },
    section: {
        marginTop: rpx(16),
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: rpx(16),
    },
    sectionTitle: {
        fontSize: rpx(32),
        fontWeight: "600",
    },
    sectionMore: {
        fontSize: rpx(24),
    },
    statCard: {
        borderRadius: rpx(28),
        padding: rpx(24),
        shadowOpacity: 0.6,
        shadowRadius: rpx(20),
        shadowOffset: { width: 0, height: rpx(6) },
        elevation: 2,
    },
    statRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: rpx(8),
    },
    statBlock: {
        flex: 1,
        alignItems: "flex-start",
    },
    statDivider: {
        width: StyleSheet.hairlineWidth,
        height: rpx(56),
        marginHorizontal: rpx(20),
    },
    statValue: {
        fontSize: rpx(36),
        fontWeight: "600",
    },
    statLabel: {
        fontSize: rpx(22),
        marginTop: rpx(6),
    },
    rankRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(20),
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
        fontSize: rpx(28),
    },
    rankArtist: {
        fontSize: rpx(22),
        marginTop: rpx(4),
    },
    rankCount: {
        fontSize: rpx(22),
    },
    emptyTip: {
        fontSize: rpx(24),
        marginTop: rpx(16),
        marginLeft: rpx(4),
    },
    sheetRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: rpx(18),
        paddingHorizontal: rpx(20),
        borderRadius: rpx(24),
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: rpx(12),
    },
    sheetIcon: {
        width: rpx(72),
        height: rpx(72),
        borderRadius: rpx(18),
        alignItems: "center",
        justifyContent: "center",
        marginRight: rpx(16),
    },
    sheetInfo: {
        flex: 1,
    },
    sheetTitle: {
        fontSize: rpx(28),
    },
    sheetCount: {
        fontSize: rpx(22),
        marginTop: rpx(4),
    },
});
