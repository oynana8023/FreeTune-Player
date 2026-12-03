import React from "react";
import { StyleSheet, View } from "react-native";

import { useConceptPalette } from "@/constants/conceptTokens";
import { useBreakpoint } from "@/hooks/useOrientation";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";

/**
 * 首页顶栏（概念版）
 *
 * 只保留「问候语 + 大标题」。搜索入口已由左侧常驻导航的独立搜索页承担，
 * 首页不再放通栏搜索框（避免重复、节省竖向空间）。
 * 顶栏不放设置入口：设置在左侧导航分组与「我的」页。
 */
export default function NavBar() {
    const palette = useConceptPalette();
    const breakpoint = useBreakpoint();
    const isWide = breakpoint !== "compact";

    return (
        <View style={styles.appbar}>
            <View
                style={[styles.content, isWide ? styles.wideContent : null]}>
                <View style={styles.titleGroup}>
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.greeting,
                            { color: palette.textSecondary },
                        ]}>
                        {getGreeting()}
                    </Text>
                    <Text
                        numberOfLines={1}
                        accessibilityRole="header"
                        style={[styles.title, { color: palette.text }]}>
                        发现音乐
                    </Text>
                </View>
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
    greeting: {
        fontSize: rpx(22),
        marginBottom: rpx(2),
    },
    title: {
        fontSize: rpx(46),
        fontWeight: "700",
        letterSpacing: rpx(1),
    },
});
