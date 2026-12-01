import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import rpx from "@/utils/rpx";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";

interface IProps {
    /** 点右上角方形封面：播放页进歌词页，歌词页返回播放页 */
    onCoverPress?: () => void;
}

/**
 * 播放器共享顶部栏（新布局）
 *
 * 左：圆形收起按钮（向下箭头）｜中：歌名 + 歌手｜右：方形封面缩略图。
 * 播放页 / 歌词页共用，颜色走暖阳前景 token，不强改效果图配色。
 */
export default function PlayerHeader(props: IProps) {
    const { onCoverPress } = props;
    const navigation = useNavigation();
    const musicItem = useCurrentMusic();
    const fg = usePlayerForeground();
    const palette = useConceptPalette();
    const musicState = useMusicState();

    const artwork =
        typeof musicItem?.artwork === "string" ? musicItem.artwork : undefined;

    return (
        <View style={styles.header}>
            {/* 圆形收起按钮：向下箭头 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="收起播放页"
                onPress={() => navigation.goBack()}
                style={({ pressed }) => [
                    styles.roundBtn,
                    {
                        backgroundColor: palette.iconButtonBg,
                        opacity: pressed ? 0.6 : 1,
                    },
                ]}>
                <View style={styles.chevronWrap}>
                    <Icon
                        name="arrow-long-left"
                        size={rpx(34)}
                        color={fg.primary}
                    />
                </View>
            </Pressable>

            {/* 居中歌名 + 歌手 */}
            <View style={styles.titleGroup}>
                <Text
                    numberOfLines={1}
                    style={[styles.title, { color: fg.primary }]}>
                    {musicItem?.title ?? "--"}
                </Text>
                <Text
                    numberOfLines={1}
                    style={[styles.artist, { color: fg.secondary }]}>
                    {musicItem?.artist ?? ""}
                    {musicIsPaused(musicState) ? "" : " · 正在播放"}
                </Text>
            </View>

            {/* 右上角方形封面 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="切换封面/歌词"
                onPress={onCoverPress}
                style={({ pressed }) => [
                    styles.coverBtn,
                    { opacity: pressed ? 0.6 : 1 },
                ]}>
                <FastImage
                    style={styles.cover}
                    source={artwork}
                    placeholderSource={ImgAsset.albumDefault}
                />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        width: "100%",
        height: rpx(150),
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(24),
    },
    roundBtn: {
        width: rpx(88),
        height: rpx(88),
        borderRadius: rpx(44),
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "rgba(0,0,0,0.08)",
        shadowOffset: { width: 0, height: rpx(4) },
        shadowOpacity: 1,
        shadowRadius: rpx(10),
        elevation: 3,
    },
    // arrow-long-left 指向左，旋转 -90° 变成向下的收起箭头
    chevronWrap: {
        transform: [{ rotate: "270deg" }],
    },
    titleGroup: {
        flex: 1,
        alignItems: "center",
        marginHorizontal: rpx(16),
    },
    title: {
        fontSize: rpx(34),
        fontWeight: "700",
        includeFontPadding: false,
    },
    artist: {
        fontSize: rpx(22),
        marginTop: rpx(6),
        includeFontPadding: false,
    },
    coverBtn: {
        width: rpx(88),
        height: rpx(88),
        borderRadius: rpx(16),
        overflow: "hidden",
        shadowColor: "rgba(0,0,0,0.12)",
        shadowOffset: { width: 0, height: rpx(4) },
        shadowOpacity: 1,
        shadowRadius: rpx(10),
        elevation: 3,
    },
    cover: {
        width: "100%",
        height: "100%",
    },
});
