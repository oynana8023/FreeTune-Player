import React from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigationState } from "@react-navigation/native";

import Icon, { IIconName } from "@/components/base/icon";
import Text from "@/components/base/appText";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import { DESKTOP_SIDEBAR_WIDTH } from "@/constants/uiTokens";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer, {
    useCurrentMusic,
    useMusicState,
} from "@/core/trackPlayer";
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
export default function DesktopSidebar() {
    const navigate = useNavigate();
    const palette = useConceptPalette();
    const insets = useSafeAreaInsets();
    const musicItem = useCurrentMusic();
    const musicState = useMusicState();
    const paused = musicIsPaused(musicState);

    // 当前焦点路由名（用于导航项高亮）。侧边栏挂在 NavigationContainer 内、
    // Stack 外层，这里读到的是 Stack 的 state；深层嵌套时在末尾再取一次。
    const currentRoute = useNavigationState(state => {
        const route = state.routes[state.index];
        return route?.name ?? "";
    });

    const artwork =
        typeof musicItem?.artwork === "string" ? musicItem.artwork : undefined;

    const renderGroup = (group: INavGroup) => (
        <View key={group.title} style={styles.group}>
            <Text style={[styles.groupTitle, { color: palette.textTertiary }]}>
                {group.title}
            </Text>
            {group.items.map(item => {
                const active = currentRoute === item.key;
                const color = active ? palette.accent : palette.textSecondary;
                return (
                    <Pressable
                        key={item.key}
                        accessibilityRole="button"
                        accessibilityLabel={item.label}
                        accessibilityState={{ selected: active }}
                        onPress={() => navigate(item.route as any)}
                        style={({ pressed }) => [
                            styles.navItem,
                            active && {
                                backgroundColor: palette.accentSoft,
                            },
                            { opacity: pressed ? 0.6 : 1 },
                        ]}>
                        <Icon name={item.icon} size={rpx(36)} color={color} />
                        <Text
                            numberOfLines={1}
                            style={[styles.navLabel, { color }]}>
                            {item.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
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
                onPress={() => navigate(ROUTE_PATH.HOME)}
                style={({ pressed }) => [
                    styles.brand,
                    { opacity: pressed ? 0.65 : 1 },
                ]}>
                <View style={[styles.brandIcon, { backgroundColor: palette.accent }]}>
                    <Icon
                        name="musical-note"
                        size={rpx(34)}
                        color={palette.onAccent}
                    />
                </View>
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
            </ScrollView>

            {/* 底部：迷你播放条 + 设置 */}
            <View style={styles.footer}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开播放页"
                    onPress={() => navigate(ROUTE_PATH.MUSIC_DETAIL)}
                    style={({ pressed }) => [
                        styles.miniPlayer,
                        {
                            backgroundColor: palette.surfaceMuted,
                            borderColor: palette.divider,
                            opacity: pressed ? 0.7 : 1,
                        },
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
                        style={styles.miniCtrlBtn}>
                        <Icon
                            name="skip-left"
                            size={rpx(34)}
                            color={palette.textSecondary}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={paused ? "播放" : "暂停"}
                        onPress={() => {
                            if (paused) {
                                TrackPlayer.play();
                            } else {
                                TrackPlayer.pause();
                            }
                        }}
                        style={[styles.miniCtrlBtn, styles.miniPlayBtn, {
                            backgroundColor: palette.accent,
                        }]}>
                        <Icon
                            name={paused ? "play" : "pause"}
                            size={rpx(30)}
                            color={palette.onAccent}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="下一首"
                        onPress={() => TrackPlayer.skipToNext()}
                        style={styles.miniCtrlBtn}>
                        <Icon
                            name="skip-right"
                            size={rpx(34)}
                            color={palette.textSecondary}
                        />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="设置"
                        onPress={() => navigate(ROUTE_PATH.SETTING)}
                        style={[styles.miniCtrlBtn, styles.settingBtn]}>
                        <Icon
                            name="cog-8-tooth"
                            size={rpx(34)}
                            color={palette.textSecondary}
                        />
                    </Pressable>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: "column",
        borderRightWidth: StyleSheet.hairlineWidth,
        flexShrink: 0,
    },
    brand: {
        height: 76,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 20,
    },
    brandIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    brandTextGroup: {
        marginLeft: 12,
    },
    brandName: {
        fontSize: 18,
        fontWeight: "700",
    },
    brandSlogan: {
        fontSize: 11,
        marginTop: 2,
    },
    navScroll: {
        flex: 1,
    },
    navScrollContent: {
        paddingHorizontal: 12,
        paddingBottom: 12,
    },
    group: {
        marginTop: 16,
    },
    groupTitle: {
        fontSize: 11,
        paddingHorizontal: 12,
        marginBottom: 6,
        letterSpacing: 1,
    },
    navItem: {
        height: 44,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        borderRadius: 10,
        marginBottom: 2,
    },
    navLabel: {
        fontSize: 14,
        marginLeft: 14,
        flexShrink: 1,
    },
    footer: {
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 8,
    },
    miniPlayer: {
        flexDirection: "row",
        alignItems: "center",
        padding: 8,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
    },
    miniCover: {
        width: 42,
        height: 42,
        borderRadius: 8,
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
        justifyContent: "space-between",
        marginTop: 10,
        paddingHorizontal: 4,
    },
    miniCtrlBtn: {
        width: 34,
        height: 34,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 17,
    },
    miniPlayBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    settingBtn: {
        marginLeft: 2,
    },
});
