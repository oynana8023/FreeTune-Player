import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import ConceptIconButton from "@/components/base/conceptIconButton";
import Icon, { IIconName } from "@/components/base/icon";
import IconButton from "@/components/base/iconButton";
import { showPanel } from "@/components/panels/usePanel";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useMusicHistory } from "@/core/musicHistory";
import MusicSheet, { useSheetsBase, useStarredSheets } from "@/core/musicSheet";
import { formatListenDuration, usePlayStats } from "@/core/playStats";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import rpx from "@/utils/rpx";

import {
    CardRail,
    MusicCard,
    SheetCard,
} from "@/pages/home/components/homeBody/cardRail";

/**
 * 「我的」页面（概念版结构 · 2026-12 重构）
 *
 * 顺序：音乐时光机（置顶，只展示统计）→ 继续收听 → 我的歌单 / 收藏歌单。
 * 与原型的差别：不登录，所以没有头像与用户名；「最近收听」与「继续收听」
 * 功能重复，合并到继续收听，点“全部”进入历史记录页。
 *
 * 首页的横滑歌单卡、新建/导入入口、歌单列表都迁到这里，首页留给发现内容。
 */
export default function Mine() {
    const palette = useConceptPalette();
    const navigate = useNavigate();

    const sheets = useSheetsBase();
    const starredSheets = useStarredSheets();
    const stats = usePlayStats();
    const history = useMusicHistory();

    const favoriteSheet = sheets.find(it => it.id === MusicSheet.defaultSheet.id);
    /**
     * useSheetsBase() 只含本地歌单（含默认「我喜欢」），platform 恒为「本地」，
     * 不能用 !it.platform 过滤——那样会把自建歌单全排除。
     */
    const mySheets = sheets.filter(it => it.id !== MusicSheet.defaultSheet.id);
    const recentList = history.slice(0, 8);

    // 顶部三个快捷入口，点击都落到真实功能页
    const quickEntries: {
        key: string;
        icon: IIconName;
        label: string;
        onPress: () => void;
    }[] = [
        {
            key: "favorite",
            icon: "heart",
            label: "喜欢",
            onPress: () => openSheet(favoriteSheet?.id),
        },
        {
            key: "recent",
            icon: "clock-outline",
            label: "最近",
            onPress: () => navigate(ROUTE_PATH.HISTORY),
        },
        {
            key: "local",
            icon: "folder-music-outline",
            label: "本地",
            onPress: () => navigate(ROUTE_PATH.LOCAL),
        },
    ];

    const openSheet = (id?: string) => {
        if (id) {
            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, { id });
        }
    };

    const renderSheetRow = (
        key: string,
        icon: IIconName,
        title: string,
        count: string,
        onPress: () => void,
    ) => (
        <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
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
                <Icon name={icon} size={rpx(32)} color={palette.accent} />
            </View>
            <View style={styles.sheetInfo}>
                <Text
                    numberOfLines={1}
                    style={[styles.sheetTitle, { color: palette.text }]}>
                    {title}
                </Text>
                <Text
                    style={[
                        styles.sheetCount,
                        { color: palette.textTertiary },
                    ]}>
                    {count}
                </Text>
            </View>
            <Icon
                name="arrow-right-end-on-rectangle"
                size={rpx(28)}
                color={palette.textTertiary}
            />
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

            {/* 音乐时光机：置顶，只展示统计，点进去是统计页而非历史列表 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="音乐时光机，查看听歌统计"
                onPress={() => navigate(ROUTE_PATH.MUSIC_TIMELINE)}
                style={({ pressed }) => [
                    styles.heroCard,
                    {
                        backgroundColor: palette.surface,
                        shadowColor: palette.shadow,
                        opacity: pressed ? 0.92 : 1,
                    },
                ]}>
                <View style={styles.heroTop}>
                    <View
                        style={[
                            styles.heroBadge,
                            { backgroundColor: palette.accentSoft },
                        ]}>
                        <Text
                            style={[
                                styles.heroBadgeText,
                                { color: palette.accent },
                            ]}>
                            你的听歌记忆
                        </Text>
                    </View>
                    <Icon
                        name="clock-outline"
                        size={rpx(38)}
                        color={palette.accent}
                    />
                </View>
                <View style={styles.heroTitleRow}>
                    <Text style={[styles.heroTitle, { color: palette.text }]}>
                        音乐
                    </Text>
                    <Text
                        style={[
                            styles.heroTitle,
                            { color: palette.accent },
                        ]}>
                        时光机
                    </Text>
                </View>
                <Text
                    style={[styles.heroSub, { color: palette.textSecondary }]}>
                    每一次播放，都留在这里
                </Text>
                <View
                    style={[
                        styles.heroDivider,
                        { backgroundColor: palette.divider },
                    ]}
                />
                <View style={styles.heroStats}>
                    <View style={styles.heroStatBlock}>
                        <Text
                            style={[
                                styles.heroStatValue,
                                { color: palette.text },
                            ]}>
                            {formatListenDuration(stats.totalListenMs)}
                        </Text>
                        <Text
                            style={[
                                styles.heroStatLabel,
                                { color: palette.textTertiary },
                            ]}>
                            累计收听
                        </Text>
                    </View>
                    <View style={styles.heroStatBlock}>
                        <Text
                            style={[
                                styles.heroStatValue,
                                { color: palette.text },
                            ]}>
                            {`${stats.totalPlayCount} 次`}
                        </Text>
                        <Text
                            style={[
                                styles.heroStatLabel,
                                { color: palette.textTertiary },
                            ]}>
                            累计播放
                        </Text>
                    </View>
                    <View style={styles.heroStatBlock}>
                        <Text
                            style={[
                                styles.heroStatValue,
                                { color: palette.text },
                            ]}>
                            {`${stats.entries.length} 首`}
                        </Text>
                        <Text
                            style={[
                                styles.heroStatLabel,
                                { color: palette.textTertiary },
                            ]}>
                            听过的歌
                        </Text>
                    </View>
                </View>
                <Text
                    style={[
                        styles.heroMore,
                        { color: palette.accent },
                    ]}>
                    查看听歌统计 ›
                </Text>
            </Pressable>

            {/* 三个快捷入口：喜欢 / 最近 / 本地 */}
            <View style={styles.quickRow}>
                {quickEntries.map(entry => (
                    <Pressable
                        key={entry.key}
                        accessibilityRole="button"
                        accessibilityLabel={entry.label}
                        onPress={entry.onPress}
                        style={({ pressed }) => [
                            styles.quickItem,
                            {
                                backgroundColor: palette.surface,
                                borderColor: palette.divider,
                                opacity: pressed ? 0.7 : 1,
                            },
                        ]}>
                        <View
                            style={[
                                styles.quickCircle,
                                { backgroundColor: palette.accentSoft },
                            ]}>
                            <Icon
                                name={entry.icon}
                                size={rpx(40)}
                                color={palette.accent}
                            />
                        </View>
                        <Text
                            style={[
                                styles.quickLabel,
                                { color: palette.text },
                            ]}>
                            {entry.label}
                        </Text>
                    </Pressable>
                ))}
            </View>

            {/* 继续收听：点单曲直接播放，点“全部”进入历史记录 */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text
                        onPress={() => navigate(ROUTE_PATH.HISTORY)}
                        style={[styles.sectionTitle, { color: palette.text }]}>
                        继续收听
                    </Text>
                    <Text
                        onPress={() => navigate(ROUTE_PATH.HISTORY)}
                        style={[
                            styles.sectionMore,
                            { color: palette.textTertiary },
                        ]}>
                        {recentList.length ? "全部 ›" : ""}
                    </Text>
                </View>
                {recentList.length ? (
                    <CardRail>
                        {recentList.map((musicItem, index) => (
                            <MusicCard
                                key={`${musicItem.platform}-${musicItem.id}-${index}`}
                                musicItem={musicItem}
                                onPress={() =>
                                    TrackPlayer.playWithReplacePlayList(
                                        musicItem,
                                        history,
                                    )
                                }
                            />
                        ))}
                    </CardRail>
                ) : (
                    <Text
                        style={[
                            styles.emptyTip,
                            { color: palette.textTertiary },
                        ]}>
                        还没有播放记录，听几首歌这里就会出现
                    </Text>
                )}
            </View>

            {/* 我的歌单：我喜欢 + 自建歌单；收藏歌单作为并列入口 */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <View style={styles.sheetTabs}>
                        <Text
                            style={[styles.sectionTitle, { color: palette.text }]}>
                            {`我的歌单 ${sheets.length}`}
                        </Text>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="收藏歌单"
                            onPress={() => navigate(ROUTE_PATH.STARRED_SHEETS)}>
                            <Text
                                style={[
                                    styles.sheetTabLink,
                                    { color: palette.accent },
                                ]}>
                                收藏歌单
                            </Text>
                        </Pressable>
                    </View>
                    <View style={styles.sheetActions}>
                        <IconButton
                            name="plus"
                            sizeType="normal"
                            accessibilityLabel="新建歌单"
                            onPress={() => showPanel("CreateMusicSheet")}
                        />
                        <IconButton
                            name="inbox-arrow-down"
                            sizeType="normal"
                            accessibilityLabel="导入歌单"
                            style={styles.actionIconGap}
                            onPress={() => showPanel("ImportMusicSheet")}
                        />
                    </View>
                </View>
                <CardRail>
                    {favoriteSheet ? (
                        <SheetCard
                            title="我喜欢"
                            cover={favoriteSheet.coverImg ?? favoriteSheet.artwork}
                            countText={`${favoriteSheet.worksNum ?? 0} 首`}
                            onPress={() => openSheet(favoriteSheet.id)}
                        />
                    ) : null}
                    {mySheets.map(sheet => (
                        <SheetCard
                            key={sheet.id}
                            title={sheet.title ?? "未命名歌单"}
                            cover={sheet.coverImg ?? sheet.artwork}
                            countText={`${sheet.worksNum ?? 0} 首`}
                            onPress={() => openSheet(sheet.id)}
                        />
                    ))}
                </CardRail>

                {/* 列表：自建歌单 */}
                <Text
                    style={[
                        styles.listCaption,
                        { color: palette.textSecondary },
                    ]}>
                    {`我创建的歌单 ${mySheets.length}`}
                </Text>
                {mySheets.length ? (
                    mySheets.map(sheet =>
                        renderSheetRow(
                            sheet.id,
                            "musical-note",
                            sheet.title ?? "未命名歌单",
                            `${sheet.worksNum ?? 0} 首`,
                            () => openSheet(sheet.id),
                        ),
                    )
                ) : (
                    <Text
                        style={[
                            styles.emptyTip,
                            { color: palette.textTertiary },
                        ]}>
                        点上面的「+」新建一个歌单
                    </Text>
                )}

                {/* 列表：收藏歌单（插件源，走插件歌单详情） */}
                <Text
                    style={[
                        styles.listCaption,
                        styles.listCaptionGap,
                        { color: palette.textSecondary },
                    ]}>
                    {`收藏歌单 ${starredSheets.length}`}
                </Text>
                {starredSheets.length ? (
                    <>
                        {starredSheets.slice(0, 5).map(sheet =>
                            renderSheetRow(
                                `starred-${sheet.id}`,
                                "bookmark-square",
                                sheet.title ?? "未命名歌单",
                                sheet.artist ?? "收藏的歌单",
                                () =>
                                    navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                        sheetInfo: sheet,
                                    }),
                            ),
                        )}
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => navigate(ROUTE_PATH.STARRED_SHEETS)}
                            style={styles.viewAll}>
                            <Text
                                style={[
                                    styles.viewAllText,
                                    { color: palette.accent },
                                ]}>
                                查看全部收藏 ›
                            </Text>
                        </Pressable>
                    </>
                ) : (
                    <Text
                        style={[
                            styles.emptyTip,
                            { color: palette.textTertiary },
                        ]}>
                        在插件歌单页点收藏，歌单会出现在这里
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
        paddingBottom: rpx(64),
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
    heroCard: {
        borderRadius: rpx(32),
        padding: rpx(28),
        shadowOpacity: 0.7,
        shadowRadius: rpx(24),
        shadowOffset: { width: 0, height: rpx(8) },
        elevation: 3,
    },
    heroTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    heroBadge: {
        paddingHorizontal: rpx(16),
        paddingVertical: rpx(8),
        borderRadius: rpx(16),
    },
    heroBadgeText: {
        fontSize: rpx(20),
        fontWeight: "600",
    },
    heroTitleRow: {
        flexDirection: "row",
        alignItems: "baseline",
        marginTop: rpx(18),
    },
    heroTitle: {
        fontSize: rpx(76),
        fontWeight: "800",
        letterSpacing: rpx(2),
        lineHeight: rpx(92),
    },
    heroSub: {
        fontSize: rpx(24),
        marginTop: rpx(2),
    },
    heroDivider: {
        height: StyleSheet.hairlineWidth,
        marginVertical: rpx(24),
    },
    heroStats: {
        flexDirection: "row",
    },
    heroStatBlock: {
        flex: 1,
    },
    heroStatValue: {
        fontSize: rpx(28),
        fontWeight: "700",
    },
    heroStatLabel: {
        fontSize: rpx(20),
        marginTop: rpx(8),
    },
    heroMore: {
        fontSize: rpx(22),
        marginTop: rpx(24),
    },
    section: {
        marginTop: rpx(36),
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: rpx(16),
        paddingHorizontal: rpx(2),
    },
    sectionTitle: {
        fontSize: rpx(34),
        fontWeight: "700",
    },
    sectionMore: {
        fontSize: rpx(24),
    },
    sheetTabs: {
        flexDirection: "row",
        alignItems: "baseline",
    },
    sheetTabLink: {
        fontSize: rpx(26),
        fontWeight: "600",
        marginLeft: rpx(24),
    },
    sheetActions: {
        flexDirection: "row",
        alignItems: "center",
    },
    // 右上角「+」与「导入」拉开间距，避免误触
    actionIconGap: {
        marginLeft: rpx(32),
    },
    quickRow: {
        flexDirection: "row",
        marginTop: rpx(28),
    },
    quickItem: {
        flex: 1,
        alignItems: "center",
        paddingVertical: rpx(22),
        marginHorizontal: rpx(6),
        borderRadius: rpx(24),
        borderWidth: StyleSheet.hairlineWidth,
    },
    quickCircle: {
        width: rpx(84),
        height: rpx(84),
        borderRadius: rpx(42),
        alignItems: "center",
        justifyContent: "center",
    },
    quickLabel: {
        fontSize: rpx(24),
        fontWeight: "600",
        marginTop: rpx(12),
    },
    emptyTip: {
        fontSize: rpx(24),
        lineHeight: rpx(36),
        marginTop: rpx(8),
    },
    listCaption: {
        fontSize: rpx(24),
        marginTop: rpx(24),
        marginBottom: rpx(12),
        marginLeft: rpx(2),
    },
    listCaptionGap: {
        marginTop: rpx(36),
    },
    sheetRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: rpx(16),
        paddingHorizontal: rpx(20),
        borderRadius: rpx(24),
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: rpx(12),
    },
    sheetIcon: {
        width: rpx(68),
        height: rpx(68),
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
    viewAll: {
        paddingVertical: rpx(12),
        alignItems: "center",
    },
    viewAllText: {
        fontSize: rpx(24),
    },
});
