import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Icon, { IIconName } from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import MusicSheet from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useBreakpoint } from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";

interface IEntry {
    key: string;
    icon: IIconName;
    label: string;
    onPress: (navigate: ReturnType<typeof useNavigate>) => void;
}

/**
 * 首页圆形快捷入口（概念版顶部宫格）
 *
 * 只放我们真实具备的能力，原型里的「免费听 / 乐库 / 音乐日历」等一律不做。
 * 第 6 格放「插件」：开放音乐源是这个项目的核心定位，值得在首屏露出来。
 */
const ENTRIES: IEntry[] = [
    {
        key: "favorite",
        icon: "heart",
        label: "我的喜欢",
        onPress: navigate =>
            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                id: MusicSheet.defaultSheet.id,
            }),
    },
    {
        key: "local",
        icon: "folder-music-outline",
        label: "本地音乐",
        onPress: navigate => navigate(ROUTE_PATH.LOCAL),
    },
    {
        key: "history",
        icon: "clock-outline",
        label: "播放历史",
        onPress: navigate => navigate(ROUTE_PATH.HISTORY),
    },
    {
        key: "recommend",
        icon: "fire",
        label: "推荐歌单",
        onPress: navigate => navigate(ROUTE_PATH.RECOMMEND_SHEETS),
    },
    {
        key: "toplist",
        icon: "trophy",
        label: "排行榜",
        onPress: navigate => navigate(ROUTE_PATH.TOP_LIST),
    },
    {
        key: "plugin",
        icon: "code-bracket-square",
        label: "插件",
        onPress: navigate =>
            navigate(ROUTE_PATH.SETTING, {
                type: "plugin",
            }),
    },
];

export default function QuickEntries() {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const breakpoint = useBreakpoint();

    // 手机竖屏 3 列 × 2 行；折叠内屏 / 阔直板 / 平板一行铺满
    const columns = breakpoint === "compact" ? 3 : 6;
    const itemWidth = `${100 / columns}%` as const;

    return (
        <View style={styles.grid}>
            {ENTRIES.map(entry => (
                <Pressable
                    key={entry.key}
                    accessibilityRole="button"
                    accessibilityLabel={entry.label}
                    onPress={() => entry.onPress(navigate)}
                    style={({ pressed }) => [
                        styles.item,
                        { width: itemWidth, opacity: pressed ? 0.6 : 1 },
                    ]}>
                    <View
                        style={[
                            styles.circle,
                            { backgroundColor: palette.iconButtonBg },
                        ]}>
                        <Icon
                            name={entry.icon}
                            size={rpx(40)}
                            color={palette.accent}
                        />
                    </View>
                    <Text
                        numberOfLines={1}
                        style={[styles.label, { color: palette.text }]}>
                        {entry.label}
                    </Text>
                </Pressable>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        paddingHorizontal: rpx(20),
    },
    item: {
        alignItems: "center",
        paddingVertical: rpx(10),
    },
    circle: {
        width: rpx(104),
        height: rpx(104),
        borderRadius: rpx(52),
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#0C5B78",
        shadowOffset: { width: 0, height: rpx(6) },
        shadowOpacity: 0.1,
        shadowRadius: rpx(14),
        elevation: 3,
    },
    label: {
        fontSize: rpx(24),
        marginTop: rpx(12),
        fontWeight: "500",
    },
});
