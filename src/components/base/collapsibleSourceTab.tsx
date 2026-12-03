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
 * 标题栏右侧的「展开音源」箭头按钮。
 * 放在 AppBar 的 actionComponent 插槽里，位置正是页面标题栏最右侧。
 * 橙色圆形 + 向下箭头；展开后箭头翻转向上。折叠/展开都常驻可见。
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
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            onPress={onPress}
            style={({ pressed }) => [
                styles.expandBtn,
                {
                    backgroundColor: palette.accentSoft,
                    borderColor: palette.accent,
                    opacity: pressed ? 0.7 : 1,
                },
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
 *    - 折叠时音源名完全不显示（默认折叠）。
 * 2. 非受控模式（搜索页等）：
 *    - 本组件自己渲染一行头部「音源」胶囊 + 右侧箭头，点击展开。
 *
 * 胶囊样式沿用原来的观感，数据 / 切换逻辑完全不变。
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

    // 单音源无需切换，直接不渲染，保持界面干净
    if (!routes || routes.length <= 1) return null;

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
    expandBtn: {
        width: rpx(60),
        height: rpx(60),
        borderRadius: rpx(30),
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: "center",
        justifyContent: "center",
        marginRight: rpx(8),
    },
    expandChevron: {
        width: rpx(24),
        height: rpx(24),
        borderRightWidth: rpx(4),
        borderBottomWidth: rpx(4),
        borderRadius: rpx(2),
        marginTop: -rpx(8),
    },
    pillsRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: rpx(6),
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
