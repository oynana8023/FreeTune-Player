import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Icon from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useCurrentMusic } from "@/core/trackPlayer";
import rpx from "@/utils/rpx";

/**
 * 封面下方的歌曲信息区：歌名（大）+ 副标题（歌手）+ 专辑胶囊标签。
 * 对应效果图「外套还丢在一角 / 你搬走之后… / 大海&自由」。
 */
export default function SongInfo() {
    const palette = useConceptPalette();
    const musicItem = useCurrentMusic();

    return (
        <View style={styles.wrapper}>
            <Text
                numberOfLines={1}
                style={[styles.title, { color: palette.playerForeground }]}>
                {musicItem?.title ?? "--"}
            </Text>
            <Text
                numberOfLines={1}
                style={[styles.subtitle, { color: palette.textSecondary }]}>
                {musicItem?.album
                    ? `${musicItem.artist ?? ""} · ${musicItem.album}`
                    : musicItem?.artist ?? ""}
            </Text>
            {musicItem?.album ? (
                <View
                    style={[
                        styles.tag,
                        { backgroundColor: palette.accentSoft },
                    ]}>
                    <Icon
                        name="album-outline"
                        size={rpx(24)}
                        color={palette.accent}
                    />
                    <Text style={[styles.tagText, { color: palette.accent }]}>
                        {musicItem.album}
                    </Text>
                </View>
            ) : null}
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
    tag: {
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(18),
        paddingVertical: rpx(8),
        borderRadius: rpx(20),
        marginTop: rpx(18),
    },
    tagText: {
        fontSize: rpx(22),
        marginLeft: rpx(8),
    },
});
