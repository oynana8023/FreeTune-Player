import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View } from "react-native";

import Icon from "@/components/base/icon";
import Text from "@/components/base/appText";
import { useConceptPalette } from "@/constants/conceptTokens";
import { fontWeightConst } from "@/constants/uiConst";
import rpx from "@/utils/rpx";

interface IRoute {
    key: string;
    title?: string;
}

interface IProps {
    /** 音源路由列表（key=插件 hash，title=音源名） */
    routes: IRoute[];
    /** 当前选中的下标 */
    index: number;
    /** 切换到指定 key */
    jumpTo: (key: string) => void;
}

/**
 * 可折叠音源切换器
 * =================================
 * 用于榜单 / 推荐歌单 / 搜索结果等「按音源分页」的场景。
 *
 * 交互（用户要求）：
 * - 默认只显示一行「音源」头部：左边胶囊图标 + 「音源」，右边一个向下箭头；
 * - 音源名称（胶囊按钮）默认隐藏，不展示，避免杂乱；
 * - 点头部整体 / 箭头 → 展开，露出原本好看的胶囊音源列表；
 * - 点某个胶囊 → 切换音源并自动收起；
 * - 只有 1 个音源时无需切换，整个控件不渲染。
 *
 * 胶囊样式沿用原来的观感，数据 / 切换逻辑完全不变。
 */
export default function CollapsibleSourceTab({ routes, index, jumpTo }: IProps) {
    const palette = useConceptPalette();
    const [expanded, setExpanded] = useState(false);
    const rotation = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(rotation, {
            toValue: expanded ? 1 : 0,
            duration: 180,
            useNativeDriver: true,
        }).start();
    }, [expanded, rotation]);

    // 单音源无需切换，直接不渲染，保持界面干净
    if (!routes || routes.length <= 1) return null;

    const chevronRotate = rotation.interpolate({
        inputRange: [0, 1],
        outputRange: ["45deg", "225deg"],
    });

    const handleSelect = (key: string) => {
        setExpanded(false);
        jumpTo(key);
    };

    return (
        <View style={styles.container}>
            {/* 头部：左边「音源」胶囊，右边向下展开箭头，整行可点 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={expanded ? "收起音源列表" : "展开音源列表"}
                accessibilityState={{ expanded }}
                hitSlop={{ top: 6, bottom: 6 }}
                onPress={() => setExpanded(v => !v)}
                style={({ pressed }) => [
                    styles.header,
                    { opacity: pressed ? 0.7 : 1 },
                ]}>
                <View
                    style={[
                        styles.sourcePill,
                        {
                            backgroundColor: palette.surfaceGlass,
                            borderColor: palette.divider,
                        },
                    ]}>
                    <Icon name="circle-stack" size={rpx(28)} color={palette.accent} />
                    <Text style={[styles.sourceLabel, { color: palette.text }]}>音源</Text>
                </View>
                {/* 醒目的橙色圆形展开按钮，折叠/展开常驻显示，绝不再"看不见" */}
                <Animated.View
                    accessibilityElementsHidden
                    style={[
                        styles.chevronWrap,
                        {
                            backgroundColor: palette.accentSoft,
                            borderColor: palette.accent,
                        },
                    ]}>
                    <Animated.View
                        style={[
                            styles.chevron,
                            { borderColor: palette.accent, transform: [{ rotate: chevronRotate }] },
                        ]}
                    />
                </Animated.View>
            </Pressable>

            {/* 展开后露出原本好看的胶囊音源列表 */}
            {expanded && (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pillsRow}>
                    {routes.map((route, i) => {
                        const active = i === index;
                        return (
                            <Pressable
                                key={route.key}
                                accessibilityRole="button"
                                accessibilityLabel={route.title ?? "未知音源"}
                                accessibilityState={{ selected: active }}
                                onPress={() => handleSelect(route.key)}
                                style={({ pressed }) => [
                                    styles.pill,
                                    {
                                        backgroundColor: active
                                            ? palette.accentSoft
                                            : palette.surfaceGlass,
                                        borderColor: active ? palette.accent : palette.divider,
                                        opacity: pressed ? 0.7 : 1,
                                    },
                                ]}>
                                <Text
                                    numberOfLines={1}
                                    style={[
                                        styles.pillText,
                                        active ? styles.pillTextActive : styles.pillTextInactive,
                                        {
                                            color: active
                                                ? palette.accent
                                                : palette.textSecondary,
                                        },
                                    ]}>
                                    {route.title ?? "未知音源"}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: rpx(32),
        paddingVertical: rpx(10),
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: rpx(56),
    },
    sourcePill: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(22),
        paddingVertical: rpx(10),
        borderRadius: rpx(28),
        borderWidth: StyleSheet.hairlineWidth,
    },
    sourceLabel: {
        fontSize: rpx(26),
        fontWeight: "600",
        marginLeft: rpx(10),
    },
    chevronWrap: {
        width: rpx(56),
        height: rpx(56),
        borderRadius: rpx(28),
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: "center",
        justifyContent: "center",
        marginLeft: rpx(12),
    },
    chevron: {
        width: rpx(22),
        height: rpx(22),
        borderRightWidth: rpx(4),
        borderBottomWidth: rpx(4),
        borderRadius: rpx(2),
        marginTop: -rpx(8),
    },
    pillsRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: rpx(16),
        paddingBottom: rpx(4),
    },
    pill: {
        paddingHorizontal: rpx(26),
        paddingVertical: rpx(12),
        borderRadius: rpx(30),
        borderWidth: StyleSheet.hairlineWidth,
        marginRight: rpx(16),
    },
    pillText: {
        fontSize: rpx(26),
        maxWidth: rpx(220),
    },
    pillTextActive: {
        fontWeight: fontWeightConst.bolder,
    },
    pillTextInactive: {
        fontWeight: fontWeightConst.medium,
    },
});
