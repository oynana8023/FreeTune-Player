import React, { useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSetAtom } from "jotai";

import { useConceptPalette } from "@/constants/conceptTokens";
import { useBreakpoint } from "@/hooks/useOrientation";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";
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
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.greeting,
                            isWide && styles.greetingWide,
                            { color: palette.textSecondary },
                        ]}>
                        {getGreeting()}
                    </Text>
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
                            {
                                backgroundColor: palette.surfaceGlass,
                                opacity: pressed ? 0.6 : 1,
                            },
                        ]}>
                        <Icon
                            name="magnifying-glass"
                            size={rpx(40)}
                            color={palette.textSecondary}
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
                        { backgroundColor: palette.surfaceGlass, opacity: pressed ? 0.6 : 1 },
                    ]}>
                    <Animated.View style={{ transform: [{ rotate }] }}>
                        <Icon
                            name="arrow-path"
                            size={rpx(40)}
                            color={palette.textSecondary}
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
    // 宽屏（横屏/平板）：rpx 以短边=屏高为基准，标题会被放大到挤占内容，
    // 这里收紧上下留白 + 缩小字号，把竖向空间还给可滚动内容。
    appbarWide: {
        paddingTop: rpx(4),
        paddingBottom: rpx(2),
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
        width: rpx(72),
        height: rpx(72),
        borderRadius: rpx(36),
        alignItems: "center",
        justifyContent: "center",
        marginRight: rpx(16),
    },
    refreshBtn: {
        width: rpx(72),
        height: rpx(72),
        borderRadius: rpx(36),
        alignItems: "center",
        justifyContent: "center",
    },
    greeting: {
        fontSize: rpx(22),
        marginBottom: rpx(2),
    },
    greetingWide: {
        fontSize: rpx(16),
        marginBottom: 0,
    },
    title: {
        fontSize: rpx(46),
        fontWeight: "700",
        letterSpacing: rpx(1),
    },
    titleWide: {
        fontSize: rpx(30),
        lineHeight: rpx(38),
    },
});
