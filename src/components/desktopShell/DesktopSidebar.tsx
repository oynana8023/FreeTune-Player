import React, { memo } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtom, useAtomValue } from "jotai";

import Icon, { IIconName } from "@/components/base/icon";
import Text from "@/components/base/appText";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import { currentRouteAtom, navigateTo, ROUTE_PATH } from "@/core/router";
import TrackPlayer, { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import rpx from "@/utils/rpx";
import { sidebarCollapsedAtom, setSidebarCollapsed } from "./sidebarAtom";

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
                key: ROUTE_PATH.MY_SHEETS,
                label: "我的歌单",
                icon: "folder-music-outline",
                route: ROUTE_PATH.MY_SHEETS,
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
 * 【可折叠】两种形态：
 *  - 展开态（约 200dp）：暖阳黑猫 logo + 名字 + 分组文字导航 + 底部迷你播放条
 *  - 折叠态（约 64dp）：只保留居中图标，文字/分组标题隐藏，底部播放条收成封面+播放键
 *  点顶部折叠按钮切换，状态持久化；折叠态点击任一图标可直接跳转，长按/点折叠键展开看文字。
 *
 * 顶部页面标题栏（AppBar/NavBar）独立于本侧栏，永久保持极窄，与此折叠态无关。
 */
/**
 * 单个导航项：高亮状态在这里局部订阅 currentRouteAtom。
 * 折叠态下只渲染图标并居中。
 */
const NavItem = memo(function NavItem({
    item,
    collapsed,
}: {
    item: INavItem;
    collapsed: boolean;
}) {
    const palette = useConceptPalette();
    const currentRoute = useAtomValue(currentRouteAtom);
    const active = currentRoute === item.key;
    const color = active ? palette.accent : palette.textSecondary;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={collapsed ? item.label : undefined}
            accessibilityState={{ selected: active }}
            onPress={() => navigateTo(item.route as any)}
            style={({ pressed }) => [
                styles.navItem,
                collapsed && styles.navItemCollapsed,
                active && { backgroundColor: palette.accentSoft },
                { opacity: pressed ? 0.6 : 1 },
            ]}>
            <Icon name={item.icon} size={rpx(36)} color={color} />
            {!collapsed ? (
                <Text numberOfLines={1} style={[styles.navLabel, { color }]}>
                    {item.label}
                </Text>
            ) : null}
        </Pressable>
    );
});

function DesktopSidebar() {
    const palette = useConceptPalette();
    const insets = useSafeAreaInsets();
    const [collapsed, setCollapsed] = useAtom(sidebarCollapsedAtom);
    const musicItem = useCurrentMusic();
    const musicState = useMusicState();
    const paused = musicIsPaused(musicState);

    const artwork =
        typeof musicItem?.artwork === "string" ? musicItem.artwork : undefined;

    const togglePlay = () => {
        if (paused) {
            TrackPlayer.play();
        } else {
            TrackPlayer.pause();
        }
    };

    const width = collapsed ? 64 : 200;

    const renderGroup = (group: INavGroup) => (
        <View key={group.title} style={styles.group}>
            {!collapsed ? (
                <Text style={[styles.groupTitle, { color: palette.textTertiary }]}>
                    {group.title}
                </Text>
            ) : (
                <View style={styles.groupDivider} />
            )}
            {group.items.map(item => (
                <NavItem key={item.key} item={item} collapsed={collapsed} />
            ))}
        </View>
    );

    return (
        <View
            style={[
                styles.container,
                {
                    width,
                    paddingTop: insets.top,
                    paddingBottom: insets.bottom,
                    backgroundColor: palette.surface,
                    borderRightColor: palette.divider,
                },
            ]}>
            {/* 顶部：暖阳黑猫品牌位 + 折叠按钮 */}
            <View style={styles.brandWrap}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回首页"
                    onPress={() => navigateTo(ROUTE_PATH.HOME)}
                    style={({ pressed }) => [
                        styles.brand,
                        { opacity: pressed ? 0.65 : 1 },
                    ]}>
                    <FastImage
                        style={styles.brandIcon}
                        placeholderSource={ImgAsset.logoCatWarm}
                    />
                    {!collapsed ? (
                        <View style={styles.brandTextGroup}>
                            <Text
                                style={[styles.brandName, { color: palette.text }]}>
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
                    ) : null}
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={collapsed ? "展开侧栏" : "折叠侧栏"}
                    onPress={() => {
                        const next = !collapsed;
                        setCollapsed(next);
                        setSidebarCollapsed(next);
                    }}
                    style={({ pressed }) => [
                        styles.collapseBtn,
                        { opacity: pressed ? 0.5 : 1 },
                    ]}>
                    <Icon
                        name="bars-3"
                        size={rpx(30)}
                        color={palette.textTertiary}
                    />
                </Pressable>
            </View>

            {/* 中部：分组导航 */}
            <ScrollView
                style={styles.navScroll}
                contentContainerStyle={styles.navScrollContent}
                showsVerticalScrollIndicator={false}>
                {NAV_GROUPS.map(renderGroup)}
            </ScrollView>

            {/* 底部：当前播放歌曲卡片
                折叠态收成：封面 + 播放/暂停两个按钮（竖排），保留核心控制 */}
            <View style={styles.footer}>
                <View
                    style={[
                        styles.miniPlayer,
                        collapsed && styles.miniPlayerCollapsed,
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
                            collapsed && styles.miniInfoRowCollapsed,
                            { opacity: pressed ? 0.7 : 1 },
                        ]}>
                        <FastImage
                            style={styles.miniCover}
                            source={artwork}
                            placeholderSource={ImgAsset.albumDefault}
                        />
                        {!collapsed ? (
                            <View style={styles.miniInfo}>
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.miniTitle,
                                        { color: palette.text },
                                    ]}>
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
                        ) : null}
                    </Pressable>

                    <View
                        style={[
                            styles.miniControls,
                            collapsed && styles.miniControlsCollapsed,
                        ]}>
                        {!collapsed ? (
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
                        ) : null}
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
                        {!collapsed ? (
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
                        ) : null}
                    </View>
                </View>
            </View>
        </View>
    );
}

// 侧栏容器只在主题 / 当前歌曲 / 折叠状态 / 安全区变化时重渲染；
// 路由切换由内部 NavItem 各自订阅，容器本身稳定不动。
export default memo(DesktopSidebar);

const styles = StyleSheet.create({
    container: {
        flexDirection: "column",
        borderRightWidth: StyleSheet.hairlineWidth,
        flexShrink: 0,
    },
    brandWrap: {
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 84,
        paddingVertical: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(0,0,0,0.04)",
    },
    brand: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 6,
    },
    brandIcon: {
        width: 40,
        height: 40,
        // 暖阳黑猫透明底玻璃块，直接透出侧栏底色
    },
    brandTextGroup: {
        marginLeft: 9,
    },
    brandName: {
        fontSize: 17,
        fontWeight: "800",
        letterSpacing: 0.5,
    },
    brandSlogan: {
        fontSize: 10,
        marginTop: 1,
        letterSpacing: 1,
    },
    collapseBtn: {
        marginTop: 4,
        width: 40,
        height: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    navScroll: {
        flex: 1,
    },
    navScrollContent: {
        paddingHorizontal: 8,
        paddingBottom: 12,
    },
    group: {
        marginTop: 10,
    },
    groupTitle: {
        fontSize: 12,
        paddingHorizontal: 12,
        marginBottom: 4,
        letterSpacing: 1,
    },
    groupDivider: {
        height: StyleSheet.hairlineWidth,
        backgroundColor: "rgba(0,0,0,0.05)",
        marginHorizontal: 8,
        marginBottom: 6,
    },
    navItem: {
        height: 42,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        borderRadius: 10,
        marginBottom: 2,
    },
    navItemCollapsed: {
        justifyContent: "center",
        paddingHorizontal: 0,
    },
    navLabel: {
        fontSize: 15,
        marginLeft: 14,
        flexShrink: 1,
    },
    footer: {
        paddingHorizontal: 8,
        paddingTop: 10,
        paddingBottom: 12,
    },
    miniPlayer: {
        padding: 10,
        paddingBottom: 6,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
    },
    miniPlayerCollapsed: {
        paddingHorizontal: 6,
        alignItems: "center",
    },
    miniInfoRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    miniInfoRowCollapsed: {
        justifyContent: "center",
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
    miniControlsCollapsed: {
        width: "100%",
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
