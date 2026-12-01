import React from "react";
import { StyleSheet, Text, View } from "react-native";

import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";
import { useCurrentMusic } from "@/core/trackPlayer";
import rpx from "@/utils/rpx";

/**
 * 唱片下方的歌曲信息区：歌名（大）+ 副标题（歌手 · 专辑）。
 * 不放假专辑胶囊——那是照抄效果图的装饰，和暖阳风格不搭。
 */
export default function SongInfo() {
    const fg = usePlayerForeground();
    const musicItem = useCurrentMusic();

    return (
        <View style={styles.wrapper}>
            <Text
                numberOfLines={1}
                style={[styles.title, { color: fg.primary }]}>
                {musicItem?.title ?? "--"}
            </Text>
            <Text
                numberOfLines={1}
                style={[styles.subtitle, { color: fg.secondary }]}>
                {musicItem?.album
                    ? `${musicItem.artist ?? ""} · ${musicItem.album}`
                    : musicItem?.artist ?? ""}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        paddingHorizontal: rpx(40),
        paddingTop: rpx(16),
    },
    title: {
        fontSize: rpx(44),
        fontWeight: "800",
        includeFontPadding: false,
    },
    subtitle: {
        fontSize: rpx(24),
        marginTop: rpx(10),
        includeFontPadding: false,
    },
});
