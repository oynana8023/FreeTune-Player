import React, { memo, useCallback, useEffect, useRef, useState } from "react";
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
 *
 * 【v1.0.3.9 交互重构】
 *  - 折叠按钮不再单独占位，直接点顶部 logo 品牌区即可折叠/展开（省空间、更美观）；
 *  - 底部「当前播放」改为：图片+名字常态化显示，控制按钮默认隐藏、几秒后自动收起；
 *    第一次点「图片+名字」展开控制按钮，第二次点才进入播放页，避免误触。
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

/** 控制按钮自动收起延时 */
const CTRL_HIDE_DELAY = 3500;

function DesktopSidebar() {
    const palette = useConceptPalette();
    const insets = useSafeAreaInsets();
    const [collapsed, setCollapsed] = useAtom(sidebarCollapsedAtom);
    const musicItem = useCurrentMusic();
    const musicState = useMusicState();
    const paused = musicIsPaused(musicState);

    // 控制按钮显隐 + 「第一次展开 / 第二次进播放页」的点击计数
    const [controlsVisible, setControlsVisible] = useState(false);
    const tapStageRef = useRef(0);
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const artwork =
        typeof musicItem?.artwork === "string" ? musicItem.artwork : undefined;

    const togglePlay = () => {
        if (paused) {
            TrackPlayer.play();
        } else {
            TrackPlayer.pause();
        }
    };

    const clearHideTimer = useCallback(() => {
        if (hideTimerRef.current) {
            clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
        }
    }, []);

    const scheduleHide = useCallback(() => {
        clearHideTimer();
        hideTimerRef.current = setTimeout(() => {
            setControlsVisible(false);
            tapStageRef.current = 0;
        }, CTRL_HIDE_DELAY);
    }, [clearHideTimer]);

    // 切歌后重置为「未展开」态，避免上一首残留的展开状态
    useEffect(() => {
        setControlsVisible(false);
        tapStageRef.current = 0;
        clearHideTimer();
    }, [musicItem?.id, clearHideTimer]);

    useEffect(() => () => clearHideTimer(), [clearHideTimer]);

    /**
     * 点「图片+名字」：
     *  - 控制按钮未展开：第一次展开，并启动自动收起倒计时
     *  - 控制按钮已展开：进入播放页
     */
    const onMiniInfoPress = () => {
        if (!controlsVisible) {
            setControlsVisible(true);
            tapStageRef.current = 1;
            scheduleHide();
        } else {
            clearHideTimer();
            tapStageRef.current = 0;
            navigateTo(ROUTE_PATH.MUSIC_DETAIL);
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
            {/* 顶部：暖阳黑猫品牌位。点 logo 直接折叠/展开，不再单独放折叠按钮 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={collapsed ? "展开侧栏" : "折叠侧栏"}
                onPress={() => {
                    const next = !collapsed;
                    setCollapsed(next);
                    setSidebarCollapsed(next);
                }}
                style={({ pressed }) => [
                    styles.brandWrap,
                    { opacity: pressed ? 0.65 : 1 },
                ]}>
                <View style={styles.brand}>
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
                </View>
            </Pressable>

            {/* 中部：分组导航 */}
            <ScrollView
                style={styles.navScroll}
                contentContainerStyle={styles.navScrollContent}
                showsVerticalScrollIndicator={false}>
                {NAV_GROUPS.map(renderGroup)}
            </ScrollView>

            {/* 底部：当前播放歌曲卡片
                图片+名字常态显示；控制按钮默认隐藏，点「图片+名字」第一次展开，
                第二次进播放页；无操作几秒后自动收起。 */}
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
                        accessibilityLabel={
                            controlsVisible ? "打开播放页" : "展开播放控制"
                        }
                        onPress={onMiniInfoPress}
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

                    {controlsVisible ? (
                        <View
                            style={[
                                styles.miniControls,
                                collapsed && styles.miniControlsCollapsed,
                            ]}>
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
                    ) : null}
                </View>
            </View>
        </View>
    );
}

// 侧栏容器只在主题 / 当前歌曲 / 折叠状态 / 控制显隐 / 安全区变化时重渲染；
// 路由切换由内部 NavItem 各自订阅，容器本身稳定不动。
export default memo(DesktopSidebar);

const styles = StyleSheet.create({
    container: {
        flexDirection: "column",
        borderRightWidth: StyleSheet.hairlineWidth,
        flexShrink: 0,
    },
    brandWrap: {
        minHeight: 84,
        paddingVertical: 8,
        alignItems: "center",
        justifyContent: "center",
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
