import React, { useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSetAtom } from "jotai";

import { useConceptPalette } from "@/constants/conceptTokens";
import { useBreakpoint } from "@/hooks/useOrientation";
import {
    MAX_CONTENT_WIDTH,
    TOP_BAR_HEIGHT,
    TOP_BAR_ICON_SIZE,
} from "@/constants/uiTokens";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";
import Icon from "@/components/base/icon";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { homeRefreshAtom } from "../refreshAtom";

/**
 * 首页顶栏（概念版）
 *
 * 只保留「问候语 + 大标题」。宽屏下搜索入口由左侧常驻导航承担；
 * 手机端（compact）左侧没有侧栏，因此这里补一个搜索图标，
 * 否则用户必须先切到「我的」页才能搜索。
 * 顶栏不放设置入口：设置在左侧导航分组与「我的」页。
 */
export default function NavBar() {
    const palette = useConceptPalette();
    const breakpoint = useBreakpoint();
    const isWide = breakpoint !== "compact";
    const bumpRefresh = useSetAtom(homeRefreshAtom);
    const spin = useRef(new Animated.Value(0)).current;
    const navigate = useNavigate();

    // 刷新按钮点击反馈：图标旋转一圈，让用户明确知道已触发
    const onRefreshPress = () => {
        spin.setValue(0);
        Animated.timing(spin, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
        }).start(() => spin.setValue(0));
        bumpRefresh(v => v + 1);
    };
    const rotate = spin.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "360deg"],
    });

    return (
        <View style={[styles.appbar, isWide && styles.appbarWide]}>
            <View
                style={[styles.content, isWide ? styles.wideContent : null]}>
                <View style={styles.titleGroup}>
                    {/* 宽屏/桌面外壳下隐藏问候语，标题单行，顶部固定条保持极窄 */}
                    {!isWide ? (
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.greeting,
                                { color: palette.textSecondary },
                            ]}>
                            {getGreeting()}
                        </Text>
                    ) : null}
                    <Text
                        numberOfLines={1}
                        accessibilityRole="header"
                        style={[
                            styles.title,
                            isWide && styles.titleWide,
                            { color: palette.text },
                        ]}>
                        发现音乐
                    </Text>
                </View>
                {!isWide && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="搜索"
                        hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                        onPress={() => navigate(ROUTE_PATH.SEARCH_PAGE)}
                        style={({ pressed }) => [
                            styles.searchBtn,
                            { opacity: pressed ? 0.5 : 1 },
                        ]}>
                        <Icon
                            name="magnifying-glass"
                            size={TOP_BAR_ICON_SIZE}
                            color={palette.text}
                        />
                    </Pressable>
                )}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="刷新首页"
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    onPress={onRefreshPress}
                    style={({ pressed }) => [
                        styles.refreshBtn,
                        { opacity: pressed ? 0.5 : 1 },
                    ]}>
                    <Animated.View style={{ transform: [{ rotate }] }}>
                        <Icon
                            name="arrow-path"
                            size={isWide ? TOP_BAR_ICON_SIZE : rpx(38)}
                            color={palette.text}
                        />
                    </Animated.View>
                </Pressable>
            </View>
        </View>
    );
}

/** 按时段问候，避免千篇一律的「你好」 */
function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 6) {
        return "夜深了";
    }
    if (hour < 11) {
        return "早上好";
    }
    if (hour < 14) {
        return "中午好";
    }
    if (hour < 18) {
        return "下午好";
    }
    return "晚上好";
}

const styles = StyleSheet.create({
    appbar: {
        width: "100%",
        paddingTop: rpx(12),
        paddingBottom: rpx(8),
    },
    // 顶部固定条：宽屏（横屏/平板/桌面外壳）永久极窄。
    // 用固定 dp，避免 rpx 以短边为基准在横屏下把高度放大；
    // 配合隐藏问候语，标题单行，把竖向空间全部还给内容区。
    appbarWide: {
        height: TOP_BAR_HEIGHT,
        justifyContent: "center",
        paddingTop: 0,
        paddingBottom: 0,
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(24),
    },
    wideContent: {
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: "center",
        marginHorizontal: "auto",
        width: "100%",
    },
    titleGroup: {
        flex: 1,
        marginHorizontal: rpx(20),
    },
    searchBtn: {
        width: rpx(64),
        height: rpx(64),
        alignItems: "center",
        justifyContent: "center",
        marginRight: rpx(8),
    },
    refreshBtn: {
        width: rpx(64),
        height: rpx(64),
        alignItems: "center",
        justifyContent: "center",
    },
    greeting: {
        fontSize: rpx(22),
        marginBottom: rpx(2),
    },
    title: {
        fontSize: rpx(46),
        fontWeight: "700",
        letterSpacing: rpx(1),
    },
    titleWide: {
        // 极窄顶栏：固定 20dp 字号 + 单行行高，稳稳落在 46dp 高度内
        fontSize: 20,
        lineHeight: 26,
    },
});
