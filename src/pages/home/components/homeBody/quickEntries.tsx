import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Icon, { IIconName } from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useMusicHistory } from "@/core/musicHistory";
import TrackPlayer from "@/core/trackPlayer";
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
 * 首页圆形快捷入口：个性推荐 / 随便听听 / 排行榜。
 *
 * 本地音乐、我的喜欢已收进「我的」页三入口；插件入口在「我的」页右上角
 * 菜单（抽屉）里，首页不再重复摆放。
 */
const ENTRIES: IEntry[] = [
    {
        key: "recommend",
        icon: "fire",
        label: "个性推荐",
        onPress: navigate => navigate(ROUTE_PATH.RECOMMEND_SHEETS),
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
];

export default function QuickEntries() {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const history = useMusicHistory();

    const columns = 3;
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
