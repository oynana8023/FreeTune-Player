import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useCurrentMusic } from "@/core/trackPlayer";
import { useCurrentLyricItem, useLyricState } from "@/core/lyricManager";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";
import rpx from "@/utils/rpx";

interface IProps {
    /** 点整块跳完整歌词页 */
    onPress?: () => void;
}

/**
 * 封面下方的歌词预览 + 歌曲信息
 *
 * 用户要求：中间封面下方"显示一部分歌词"，点这块进入完整歌词页。
 * - 有歌词：显示当前句（高亮）+ 下一句（弱化），最多两行
 * - 无歌词：显示"暂无歌词 · 点此搜索"的友好提示
 * - 底部保留歌手 · 专辑小字
 * 全部使用暖阳前景 token，与主题一致。
 */
export default function SongInfo({ onPress }: IProps) {
    const fg = usePlayerForeground();
    const musicItem = useCurrentMusic();
    const current = useCurrentLyricItem();
    const { lyrics } = useLyricState();

    const idx = current?.index ?? -1;
    const currentText = idx >= 0 ? lyrics[idx]?.lrc : undefined;
    const nextText = idx >= 0 ? lyrics[idx + 1]?.lrc : undefined;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="查看完整歌词"
            onPress={onPress}
            style={({ pressed }) => [
                styles.wrapper,
                { opacity: pressed ? 0.7 : 1 },
            ]}>
            <View style={styles.lyricBox}>
                {currentText ? (
                    <>
                        <Text
                            numberOfLines={1}
                            style={[styles.currentLyric, { color: fg.primary }]}>
                            {currentText}
                        </Text>
                        {nextText ? (
                            <Text
                                numberOfLines={1}
                                style={[styles.nextLyric, { color: fg.dim }]}>
                                {nextText}
                            </Text>
                        ) : null}
                    </>
                ) : (
                    <Text
                        style={[styles.currentLyric, { color: fg.secondary }]}>
                        暂无歌词 · 点此查看
                    </Text>
                )}
            </View>
            <Text
                numberOfLines={1}
                style={[styles.subtitle, { color: fg.secondary }]}>
                {musicItem?.album
                    ? `${musicItem.artist ?? ""} · ${musicItem.album}`
                    : musicItem?.artist ?? ""}
            </Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        alignItems: "center",
        paddingHorizontal: rpx(48),
        paddingTop: rpx(12),
    },
    lyricBox: {
        minHeight: rpx(80),
        alignItems: "center",
        justifyContent: "center",
    },
    currentLyric: {
        fontSize: rpx(32),
        fontWeight: "600",
        textAlign: "center",
        includeFontPadding: false,
    },
    nextLyric: {
        fontSize: rpx(26),
        textAlign: "center",
        marginTop: rpx(8),
        includeFontPadding: false,
    },
    subtitle: {
        fontSize: rpx(24),
        marginTop: rpx(10),
        textAlign: "center",
        includeFontPadding: false,
    },
});
