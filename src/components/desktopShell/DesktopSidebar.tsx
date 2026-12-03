import React, { memo } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtomValue } from "jotai";

import Icon, { IIconName } from "@/components/base/icon";
import Text from "@/components/base/appText";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import { DESKTOP_SIDEBAR_WIDTH } from "@/constants/uiTokens";
import { currentRouteAtom, navigateTo, ROUTE_PATH } from "@/core/router";
import MusicSheet, { useSheetsBase } from "@/core/musicSheet";
import TrackPlayer, { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import rpx from "@/utils/rpx";

interface INavItem {
    key: string;
    label: string;
    icon: IIconName;
    route: string;
}

interface INavGroup {
    title: string;
    items: INavItem[];
}

/** 侧边栏导航分组，对齐同类软件横屏/桌面版的「发现 / 我的音乐」结构 */
const NAV_GROUPS: INavGroup[] = [
    {
        title: "发现",
        items: [
            {
                key: ROUTE_PATH.HOME,
                label: "发现音乐",
                icon: "home-outline",
                route: ROUTE_PATH.HOME,
            },
            {
                key: ROUTE_PATH.TOP_LIST,
                label: "排行榜",
                icon: "trophy",
                route: ROUTE_PATH.TOP_LIST,
            },
            {
                key: ROUTE_PATH.RECOMMEND_SHEETS,
                label: "推荐歌单",
                icon: "fire-outline",
                route: ROUTE_PATH.RECOMMEND_SHEETS,
            },
            {
                key: ROUTE_PATH.SEARCH_PAGE,
                label: "搜索",
                icon: "magnifying-glass",
                route: ROUTE_PATH.SEARCH_PAGE,
            },
        ],
    },
    {
        title: "我的音乐",
        items: [
            {
                key: ROUTE_PATH.LOCAL,
                label: "本地音乐",
                icon: "folder-music-outline",
                route: ROUTE_PATH.LOCAL,
            },
            {
                key: ROUTE_PATH.DOWNLOADING,
                label: "下载管理",
                icon: "arrow-down-tray",
                route: ROUTE_PATH.DOWNLOADING,
            },
            {
                key: ROUTE_PATH.HISTORY,
                label: "最近播放",
                icon: "clock-outline",
                route: ROUTE_PATH.HISTORY,
            },
            {
                key: ROUTE_PATH.MUSIC_TIMELINE,
                label: "听歌时光机",
                icon: "circle-stack",
                route: ROUTE_PATH.MUSIC_TIMELINE,
            },
            {
                key: ROUTE_PATH.STARRED_SHEETS,
                label: "收藏歌单",
                icon: "heart-outline",
                route: ROUTE_PATH.STARRED_SHEETS,
            },
            {
                key: ROUTE_PATH.SETTING_HOME,
                label: "设置",
                icon: "cog-8-tooth",
                route: ROUTE_PATH.SETTING_HOME,
            },
        ],
    },
];

/**
 * 桌面式左侧导航栏（FreeTune 桌面/平板/横屏布局）
 *
 * 三段落：
 *   1. 顶部：App 标识 + 名称（点按回首页）
 *   2. 中部：分组导航（发现 / 我的音乐），当前路由高亮
 *   3. 底部：迷你播放条（封面 + 信息 + 上一首/播放/下一首）+ 设置入口
 *
 * 固定在左侧，宽 DESKTOP_SIDEBAR_WIDTH（232dp）。仅在 useDesktopShell() 为 true
 * 时由 DesktopShell 挂载；竖屏不渲染，零影响。
 */
/**
 * 单个导航项：高亮状态在这里局部订阅 currentRouteAtom。
 * 这样路由切换时只重渲染「高亮发生变化的那一两个条目」，
 * 侧栏容器（品牌头 / 分组标题 / 滚动区 / 底部播放卡）保持挂载且不重渲染，
 * 视觉上左侧菜单完全静止，不会随页面切换跳动。
 */
const NavItem = memo(function NavItem({ item }: { item: INavItem }) {
    const palette = useConceptPalette();
    const currentRoute = useAtomValue(currentRouteAtom);
    const active = currentRoute === item.key;
    const color = active ? palette.accent : palette.textSecondary;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: active }}
            onPress={() => navigateTo(item.route as any)}
            style={({ pressed }) => [
                styles.navItem,
                active && { backgroundColor: palette.accentSoft },
                { opacity: pressed ? 0.6 : 1 },
            ]}>
            <Icon name={item.icon} size={rpx(36)} color={color} />
            <Text numberOfLines={1} style={[styles.navLabel, { color }]}>
                {item.label}
            </Text>
        </Pressable>
    );
});

function DesktopSidebar() {
    const palette = useConceptPalette();
    const insets = useSafeAreaInsets();
    const musicItem = useCurrentMusic();
    const musicState = useMusicState();
    const paused = musicIsPaused(musicState);

    // 横屏侧栏补回「我的歌单」：与竖屏「我的」页同源，过滤掉默认「我喜欢」歌单
    const sheets = useSheetsBase();
    const mySheets = sheets.filter(
        it => it.id !== MusicSheet.defaultSheet.id,
    );

    const artwork =
        typeof musicItem?.artwork === "string" ? musicItem.artwork : undefined;

    const togglePlay = () => {
        if (paused) {
            TrackPlayer.play();
        } else {
            TrackPlayer.pause();
        }
    };

    const renderGroup = (group: INavGroup) => (
        <View key={group.title} style={styles.group}>
            <Text style={[styles.groupTitle, { color: palette.textTertiary }]}>
                {group.title}
            </Text>
            {group.items.map(item => (
                <NavItem key={item.key} item={item} />
            ))}
        </View>
    );

    // 紧凑歌单行：音符图标 + 歌单名，点击进本地歌单详情（与竖屏「我的」页一致）
    const renderUserSheet = (sheet: IMusic.IMusicSheetItemBase) => (
        <Pressable
            key={sheet.id}
            accessibilityRole="button"
            accessibilityLabel={sheet.title ?? "未命名歌单"}
            onPress={() =>
                navigateTo(ROUTE_PATH.LOCAL_SHEET_DETAIL, { id: sheet.id })
            }
            style={({ pressed }) => [
                styles.sheetRow,
                { opacity: pressed ? 0.6 : 1 },
            ]}>
            <Icon
                name="musical-note"
                size={rpx(26)}
                color={palette.textTertiary}
            />
            <Text
                numberOfLines={1}
                style={[
                    styles.sheetRowLabel,
                    { color: palette.textSecondary },
                ]}>
                {sheet.title ?? "未命名歌单"}
            </Text>
        </Pressable>
    );

    return (
        <View
            style={[
                styles.container,
                {
                    width: DESKTOP_SIDEBAR_WIDTH,
                    paddingTop: insets.top,
                    paddingBottom: insets.bottom,
                    backgroundColor: palette.surface,
                    borderRightColor: palette.divider,
                },
            ]}>
            {/* 顶部：App 标识 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="返回首页"
                onPress={() => navigateTo(ROUTE_PATH.HOME)}
                style={({ pressed }) => [
                    styles.brand,
                    { opacity: pressed ? 0.65 : 1 },
                ]}>
                {/* 品牌图标：项目自有黄色小猫（透明底、无白边无边框），
                    不再用橙色方块 + 音符。 */}
                <FastImage
                    style={styles.brandIcon}
                    placeholderSource={ImgAsset.logoCatGold}
                />
                <View style={styles.brandTextGroup}>
                    <Text style={[styles.brandName, { color: palette.text }]}>
                        Free Tune
                    </Text>
                    <Text
                        style={[
                            styles.brandSlogan,
                            { color: palette.textTertiary },
                        ]}>
                        听见好时光
                    </Text>
                </View>
            </Pressable>

            {/* 中部：分组导航 */}
            <ScrollView
                style={styles.navScroll}
                contentContainerStyle={styles.navScrollContent}
                showsVerticalScrollIndicator={false}>
                {NAV_GROUPS.map(renderGroup)}
                {/* 我的歌单：展示用户导入/自建的歌单，最多 8 条，列表整体可滚动 */}
                <View style={styles.group}>
                    <Text
                        style={[
                            styles.groupTitle,
                            { color: palette.textTertiary },
                        ]}>
                        我的歌单
                    </Text>
                    {mySheets.length ? (
                        mySheets.slice(0, 8).map(renderUserSheet)
                    ) : (
                        <Text
                            style={[
                                styles.sheetEmptyTip,
                                { color: palette.textTertiary },
                            ]}>
                            暂无导入的歌单
                        </Text>
                    )}
                </View>
            </ScrollView>

            {/* 底部：当前播放歌曲卡片
                - 上半：封面 + 信息，点击进播放页
                - 下半：上一首 / 播放暂停 / 下一首 三个真实控制按钮
                按钮用独立 Pressable，不包在进播放页的 Pressable 内，避免点击冒泡。 */}
            <View style={styles.footer}>
                <View
                    style={[
                        styles.miniPlayer,
                        {
                            backgroundColor: palette.surfaceMuted,
                            borderColor: palette.divider,
                        },
                    ]}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="打开播放页"
                        onPress={() => navigateTo(ROUTE_PATH.MUSIC_DETAIL)}
                        style={({ pressed }) => [
                            styles.miniInfoRow,
                            { opacity: pressed ? 0.7 : 1 },
                        ]}>
                        <FastImage
                            style={styles.miniCover}
                            source={artwork}
                            placeholderSource={ImgAsset.albumDefault}
                        />
                        <View style={styles.miniInfo}>
                            <Text
                                numberOfLines={1}
                                style={[styles.miniTitle, { color: palette.text }]}>
                                {musicItem?.title ?? "暂无播放"}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.miniArtist,
                                    { color: palette.textTertiary },
                                ]}>
                                {musicItem?.artist ?? "Free Tune"}
                            </Text>
                        </View>
                    </Pressable>

                    <View style={styles.miniControls}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="上一首"
                            onPress={() => TrackPlayer.skipToPrevious()}
                            style={({ pressed }) => [
                                styles.miniCtrlBtn,
                                { opacity: pressed ? 0.5 : 1 },
                            ]}>
                            <Icon
                                name="skip-left"
                                size={rpx(34)}
                                color={palette.text}
                            />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={paused ? "播放" : "暂停"}
                            onPress={togglePlay}
                            style={({ pressed }) => [
                                styles.miniCtrlBtn,
                                styles.miniPlayBtn,
                                {
                                    backgroundColor: palette.accentSoft,
                                    opacity: pressed ? 0.6 : 1,
                                },
                            ]}>
                            <Icon
                                name={paused ? "play" : "pause"}
                                size={rpx(32)}
                                color={palette.accent}
                            />
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="下一首"
                            onPress={() => TrackPlayer.skipToNext()}
                            style={({ pressed }) => [
                                styles.miniCtrlBtn,
                                { opacity: pressed ? 0.5 : 1 },
                            ]}>
                            <Icon
                                name="skip-right"
                                size={rpx(34)}
                                color={palette.text}
                            />
                        </Pressable>
                    </View>
                </View>
            </View>
        </View>
    );
}

// 侧栏容器只在主题 / 当前歌曲 / 安全区变化时重渲染；
// 路由切换由内部 NavItem 各自订阅，容器本身稳定不动。
export default memo(DesktopSidebar);

const styles = StyleSheet.create({
    container: {
        flexDirection: "column",
        borderRightWidth: StyleSheet.hairlineWidth,
        flexShrink: 0,
    },
    brand: {
        // 从 56 进一步压到 48 并整体靠右：横屏竖向空间紧张，品牌区少占空间给下方列表
        height: 48,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        paddingHorizontal: 14,
    },
    brandIcon: {
        width: 28,
        height: 28,
        // 透明黄猫：不加背景色、不加边框，直接透出侧栏底色
    },
    brandTextGroup: {
        marginLeft: 8,
    },
    brandName: {
        fontSize: 14,
        fontWeight: "700",
    },
    brandSlogan: {
        fontSize: 9,
        marginTop: 1,
    },
    navScroll: {
        flex: 1,
    },
    navScrollContent: {
        paddingHorizontal: 12,
        paddingBottom: 12,
    },
    group: {
        marginTop: 10,
    },
    groupTitle: {
        fontSize: 10,
        paddingHorizontal: 12,
        marginBottom: 4,
        letterSpacing: 1,
    },
    // 我的歌单：紧凑单行，竖屏空间紧张时也不挤占导航
    sheetRow: {
        height: 32,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        borderRadius: 8,
        marginBottom: 1,
    },
    sheetRowLabel: {
        fontSize: 13,
        marginLeft: 10,
        flexShrink: 1,
    },
    sheetEmptyTip: {
        fontSize: 12,
        paddingHorizontal: 12,
        paddingTop: 2,
    },
    navItem: {
        height: 38,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        borderRadius: 10,
        marginBottom: 1,
    },
    navLabel: {
        fontSize: 14,
        marginLeft: 14,
        flexShrink: 1,
    },
    footer: {
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 12,
    },
    miniPlayer: {
        padding: 10,
        paddingBottom: 6,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
    },
    miniInfoRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    miniCover: {
        width: 44,
        height: 44,
        borderRadius: 10,
    },
    miniInfo: {
        flex: 1,
        marginLeft: 10,
        justifyContent: "center",
    },
    miniTitle: {
        fontSize: 13,
        fontWeight: "600",
    },
    miniArtist: {
        fontSize: 11,
        marginTop: 3,
    },
    miniControls: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginTop: 6,
    },
    miniCtrlBtn: {
        width: 44,
        height: 32,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 8,
    },
    miniPlayBtn: {
        width: 44,
        borderRadius: 16,
        marginHorizontal: 8,
    },
});
