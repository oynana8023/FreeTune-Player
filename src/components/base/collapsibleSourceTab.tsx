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
    /** 受控展开态：提供后，本组件不渲染内部头部（箭头由页面标题栏的 SourceExpandButton 提供） */
    expanded?: boolean;
    /** 受控展开态回调 */
    onExpandedChange?: (v: boolean) => void;
}

/**
 * 标题栏右侧的「展开音源」箭头按钮 —— 极简：只有一个箭头，无圆形底、无边框。
 * 放在 AppBar 的 actionComponent 插槽里，位置正是页面标题栏最右侧。
 */
export function SourceExpandButton({
    expanded,
    onPress,
}: {
    expanded: boolean;
    onPress: () => void;
}) {
    const palette = useConceptPalette();
    const rotation = useRef(new Animated.Value(expanded ? 1 : 0)).current;

    useEffect(() => {
        Animated.timing(rotation, {
            toValue: expanded ? 1 : 0,
            duration: 180,
            useNativeDriver: true,
        }).start();
    }, [expanded, rotation]);

    const chevronRotate = rotation.interpolate({
        inputRange: [0, 1],
        outputRange: ["45deg", "225deg"],
    });

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? "收起音源列表" : "展开音源列表"}
            accessibilityState={{ expanded }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
            onPress={onPress}
            style={({ pressed }) => [
                styles.expandBtn,
                { opacity: pressed ? 0.45 : 0.9 },
            ]}>
            <Animated.View
                style={[
                    styles.expandChevron,
                    {
                        borderColor: palette.accent,
                        transform: [{ rotate: chevronRotate }],
                    },
                ]}
            />
        </Pressable>
    );
}

/**
 * 可折叠音源切换器
 * =================================
 * 用于榜单 / 推荐歌单 / 搜索结果等「按音源分页」的场景。
 *
 * 两种模式：
 * 1. 受控模式（传了 expanded + onExpandedChange）：
 *    - 本组件只负责渲染「展开后的音源胶囊行」，不渲染头部；
 *    - 展开开关由页面标题栏右侧的 SourceExpandButton 控制；
 *    - 折叠时音源名完全不显示，展开后显示（含单音源）。
 * 2. 非受控模式（搜索页等）：
 *    - 本组件自己渲染一行头部「音源」胶囊 + 右侧箭头，点击展开。
 *
 * 单音源也会展开显示「当前音源」胶囊（原来直接 return null 导致点击无反应，已修复）。
 */
export default function CollapsibleSourceTab({
    routes,
    index,
    jumpTo,
    expanded: controlledExpanded,
    onExpandedChange,
}: IProps) {
    const palette = useConceptPalette();
    const [innerExpanded, setInnerExpanded] = useState(false);
    const rotation = useRef(new Animated.Value(0)).current;

    const controlled =
        controlledExpanded !== undefined && !!onExpandedChange;
    const expanded = controlled ? controlledExpanded! : innerExpanded;

    useEffect(() => {
        Animated.timing(rotation, {
            toValue: expanded ? 1 : 0,
            duration: 180,
            useNativeDriver: true,
        }).start();
    }, [expanded, rotation]);

    // 没有任何音源时不渲染；单音源仍需渲染，保证点击标题栏箭头有反馈
    if (!routes || routes.length === 0) return null;

    const chevronRotate = rotation.interpolate({
        inputRange: [0, 1],
        outputRange: ["45deg", "225deg"],
    });

    const toggle = () => {
        if (controlled) onExpandedChange!(!expanded);
        else setInnerExpanded(v => !v);
    };

    const handleSelect = (key: string) => {
        if (controlled) onExpandedChange!(false);
        else setInnerExpanded(false);
        jumpTo(key);
    };

    const single = routes.length === 1;

    return (
        <View style={styles.container}>
            {/* 非受控模式：本组件自己渲染头部（搜索页用） */}
            {!controlled && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={expanded ? "收起音源列表" : "展开音源列表"}
                    accessibilityState={{ expanded }}
                    hitSlop={{ top: 6, bottom: 6 }}
                    onPress={toggle}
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
            )}

            {/* 展开后露出音源胶囊列表（单音源也显示，避免点击无反馈） */}
            {expanded && (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pillsRow}>
                    {single ? (
                        <View
                            style={[
                                styles.pill,
                                {
                                    backgroundColor: palette.accentSoft,
                                    borderColor: palette.accent,
                                },
                            ]}>
                            <Text
                                numberOfLines={1}
                                style={[styles.pillText, styles.pillTextActive, { color: palette.accent }]}>
                                {routes[0].title ?? "未知音源"}
                            </Text>
                            <Text style={[styles.singleHint, { color: palette.textSecondary }]}>
                                当前音源
                            </Text>
                        </View>
                    ) : (
                        routes.map((route, i) => {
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
                        })
                    )}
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
    // 极简箭头：无背景、无边框，只有一个小箭头
    expandBtn: {
        width: rpx(40),
        height: rpx(56),
        alignItems: "center",
        justifyContent: "center",
    },
    expandChevron: {
        width: rpx(17),
        height: rpx(17),
        borderRightWidth: rpx(3),
        borderBottomWidth: rpx(3),
        borderRadius: rpx(2),
        marginTop: -rpx(5),
    },
    pillsRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: rpx(6),
        paddingBottom: rpx(4),
    },
    pill: {
        flexDirection: "row",
        alignItems: "center",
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
    singleHint: {
        fontSize: rpx(19),
        marginLeft: rpx(12),
    },
});
