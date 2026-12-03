import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import Icon from "@/components/base/icon";
import Text from "@/components/base/appText";
import { useConceptPalette } from "@/constants/conceptTokens";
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
 * 折叠式音源切换器
 * =================================
 * 用于榜单 / 推荐歌单 / 搜索结果等「按音源分页」的场景。
 *
 * 设计意图（用户要求）：音源名字太丑、不想默认展示。所以这里
 * - 默认只显示一个紧凑的「音源」按钮，不渲染任何音源名；
 * - 点击按钮才展开下拉列表，列出全部音源名供查看 / 切换；
 * - 选中某个音源即切换并收起，再次点按钮或点浮层外也收起。
 *
 * 用绝对定位浮层实现，不占用 TabView 场景高度；所有配色走暖阳概念色板，
 * 明暗主题自适应。仅负责「切换 UI」，数据加载与原来完全一致。
 */
export default function CollapsibleSourceTab({ routes, index, jumpTo }: IProps) {
    const palette = useConceptPalette();
    const [expanded, setExpanded] = useState(false);

    if (!routes.length) return null;

    const handleSelect = (key: string) => {
        setExpanded(false);
        jumpTo(key);
    };

    return (
        <View style={styles.container}>
            {/* 折叠态：只有「音源」二字 + 图标 + 当前序号，绝不含音源名 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="切换音源"
                accessibilityState={{ expanded }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => setExpanded(v => !v)}
                style={({ pressed }) => [
                    styles.trigger,
                    {
                        backgroundColor: expanded
                            ? palette.accentSoft
                            : palette.surfaceGlass,
                        borderColor: expanded ? palette.accent : palette.divider,
                        opacity: pressed ? 0.7 : 1,
                    },
                ]}>
                <Icon name="circle-stack" size={rpx(28)} color={palette.accent} />
                <Text
                    style={[
                        styles.triggerText,
                        { color: expanded ? palette.accent : palette.text },
                    ]}>
                    音源
                </Text>
                {routes.length > 1 && (
                    <Text style={[styles.triggerCount, { color: palette.textTertiary }]}>
                        {index + 1}/{routes.length}
                    </Text>
                )}
            </Pressable>

            {expanded && (
                <>
                    {/* 点击浮层外的区域收起；从按钮下方开始，不遮挡按钮 */}
                    <Pressable
                        accessibilityLabel="收起音源列表"
                        onPress={() => setExpanded(false)}
                        style={styles.backdrop}
                    />
                    <View
                        style={[
                            styles.dropdown,
                            {
                                backgroundColor: palette.surface,
                                borderColor: palette.divider,
                            },
                        ]}>
                        <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
                            {routes.map((route, i) => {
                                const active = i === index;
                                return (
                                    <Pressable
                                        key={route.key}
                                        accessibilityRole="button"
                                        accessibilityLabel={route.title ?? "未知音源"}
                                        onPress={() => handleSelect(route.key)}
                                        style={({ pressed }) => [
                                            styles.option,
                                            {
                                                backgroundColor: active
                                                    ? palette.accentSoft
                                                    : pressed
                                                        ? palette.surfaceMuted
                                                        : "transparent",
                                            },
                                        ]}>
                                        <Text
                                            numberOfLines={1}
                                            style={[
                                                styles.optionText,
                                                active
                                                    ? styles.optionTextActive
                                                    : styles.optionTextInactive,
                                                { color: active
                                                    ? palette.accent
                                                    : palette.textSecondary },
                                            ]}>
                                            {route.title ?? "未知音源"}
                                        </Text>
                                        {active && (
                                            <Icon
                                                name="check"
                                                size={rpx(26)}
                                                color={palette.accent}
                                            />
                                        )}
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </View>
                </>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        height: rpx(72),
        justifyContent: "center",
        paddingHorizontal: rpx(32),
        zIndex: 10,
    },
    trigger: {
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(18),
        paddingVertical: rpx(9),
        borderRadius: rpx(24),
        borderWidth: StyleSheet.hairlineWidth,
    },
    triggerText: {
        fontSize: rpx(24),
        fontWeight: "600",
        marginLeft: rpx(10),
    },
    triggerCount: {
        fontSize: rpx(20),
        marginLeft: rpx(12),
    },
    backdrop: {
        position: "absolute",
        top: "100%",
        left: 0,
        right: 0,
        height: 3000,
    },
    dropdown: {
        position: "absolute",
        top: "100%",
        left: rpx(32),
        marginTop: rpx(6),
        minWidth: rpx(280),
        maxWidth: rpx(420),
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: rpx(16),
        zIndex: 20,
        elevation: 8,
        shadowColor: "#000",
        shadowOpacity: 0.12,
        shadowRadius: rpx(12),
        shadowOffset: { width: 0, height: rpx(4) },
    },
    dropdownScroll: {
        maxHeight: rpx(560),
    },
    option: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: rpx(24),
        paddingVertical: rpx(20),
        minHeight: rpx(76),
    },
    optionText: {
        fontSize: rpx(26),
        flexShrink: 1,
    },
    optionTextActive: {
        fontWeight: "700",
    },
    optionTextInactive: {
        fontWeight: "400",
    },
});
