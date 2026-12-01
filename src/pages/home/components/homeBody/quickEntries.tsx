import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Icon, { IIconName } from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import MusicSheet from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useMusicHistory } from "@/core/musicHistory";
import TrackPlayer from "@/core/trackPlayer";
import { useBreakpoint } from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";
import Toast from "@/utils/toast";

interface IEntry {
    key: string;
    icon: IIconName;
    label: string;
    onPress: (
        navigate: ReturnType<typeof useNavigate>,
        ctx: { history: IMusic.IMusicItem[] },
    ) => void;
}

/**
 * 首页圆形快捷入口
 *
 * 前四格对齐「暖阳」设计稿：个性推荐 / 本地音乐 / 随便听听 / 排行榜。
 * - 个性推荐 → 真实推荐歌单页（插件源提供）
 * - 本地音乐 → 真实本地页
 * - 随便听听 → 从播放历史随机起播（真实行为，不造假入口）
 * - 排行榜 → 真实榜单页
 *
 * 后面两格保留「我的喜欢 / 插件」：这是上游的核心能力（收藏 + 开放音源），
 * 设计稿没有对应物，但功能一个不删。
 */
const ENTRIES: IEntry[] = [
    {
        key: "recommend",
        icon: "fire",
        label: "个性推荐",
        onPress: navigate => navigate(ROUTE_PATH.RECOMMEND_SHEETS),
    },
    {
        key: "local",
        icon: "folder-music-outline",
        label: "本地音乐",
        onPress: navigate => navigate(ROUTE_PATH.LOCAL),
    },
    {
        key: "shuffle",
        icon: "shuffle",
        label: "随便听听",
        onPress: (_navigate, ctx) => {
            const list = ctx.history;
            if (!list.length) {
                Toast.warn("还没有播放记录，先听几首歌吧");
                return;
            }
            const picked = list[Math.floor(Math.random() * list.length)];
            TrackPlayer.playWithReplacePlayList(picked, list);
        },
    },
    {
        key: "toplist",
        icon: "trophy",
        label: "排行榜",
        onPress: navigate => navigate(ROUTE_PATH.TOP_LIST),
    },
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
        key: "plugin",
        icon: "code-bracket-square",
        label: "插件",
        onPress: navigate => navigate(ROUTE_PATH.SETTING, { type: "plugin" }),
    },
];

export default function QuickEntries() {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const breakpoint = useBreakpoint();
    const history = useMusicHistory();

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
                    onPress={() => entry.onPress(navigate, { history })}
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
        shadowColor: "#DF7B45",
        shadowOffset: { width: 0, height: rpx(6) },
        shadowOpacity: 0.12,
        shadowRadius: rpx(14),
        elevation: 3,
    },
    label: {
        fontSize: rpx(24),
        marginTop: rpx(12),
        fontWeight: "500",
    },
});
