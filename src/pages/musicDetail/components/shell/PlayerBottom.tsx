import React, { useMemo } from "react";
import { InteractionManager, Pressable, StyleSheet, Text, View } from "react-native";

import Icon from "@/components/base/icon";
import { showPanel } from "@/components/panels/usePanel";
import { useI18N } from "@/core/i18n";
import PluginManager from "@/core/pluginManager";
import TrackPlayer, { useMusicState, useRepeatMode } from "@/core/trackPlayer";
import repeatModeConst from "@/constants/repeatModeConst";
import delay from "@/utils/delay";
import { musicIsPaused } from "@/utils/trackUtils";
import rpx from "@/utils/rpx";
import Toast from "@/utils/toast";
import SeekBar from "../bottom/seekBar";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";
import { useCurrentMusic } from "@/core/trackPlayer";
import { useConceptPalette } from "@/constants/conceptTokens";

/**
 * 播放器共享底部（新布局）
 *
 * 进度条 → 三圆按钮（上一首 / 播放 / 下一首）→ 底栏（循环 / 评论 / 播放列表）。
 * 播放按钮做成大号玻璃圆盘，是效果图的视觉重心。
 */
export default function PlayerBottom() {
    const fg = usePlayerForeground();
    const palette = useConceptPalette();
    const repeatMode = useRepeatMode();
    const musicState = useMusicState();
    const musicItem = useCurrentMusic();
    const { t } = useI18N();

    const supportComment = useMemo(
        () =>
            !!musicItem &&
            !!PluginManager.getByMedia(musicItem)?.supportedMethods.has(
                "getMusicComments",
            ),
        [musicItem],
    );

    const toggleRepeat = () => {
        InteractionManager.runAfterInteractions(async () => {
            await delay(20, false);
            TrackPlayer.toggleRepeatMode();
        });
    };

    const openComment = () => {
        if (!supportComment) {
            Toast.warn(t("toast.commmentNotAvaliableForCurrentMusic"));
            return;
        }
        if (musicItem) {
            showPanel("MusicComment", { musicItem });
        }
    };

    const paused = musicIsPaused(musicState);

    return (
        <View style={styles.wrapper}>
            <SeekBar />

            {/* 主播放区：上一首 / 播放 / 下一首 三圆按钮 */}
            <View style={styles.controls}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="上一首"
                    onPress={() => TrackPlayer.skipToPrevious()}
                    style={({ pressed }) => [
                        styles.sideBtn,
                        { opacity: pressed ? 0.6 : 1 },
                    ]}>
                    <Icon name="skip-left" size={rpx(52)} color={fg.primary} />
                </Pressable>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={paused ? "播放" : "暂停"}
                    onPress={() => {
                        if (paused) {
                            TrackPlayer.play();
                        } else {
                            TrackPlayer.pause();
                        }
                    }}
                    style={({ pressed }) => [
                        styles.mainBtn,
                        {
                            backgroundColor: palette.iconButtonBg,
                            opacity: pressed ? 0.7 : 1,
                        },
                    ]}>
                    <Icon
                        name={paused ? "play" : "pause"}
                        size={rpx(72)}
                        color={fg.primary}
                    />
                </Pressable>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="下一首"
                    onPress={() => TrackPlayer.skipToNext()}
                    style={({ pressed }) => [
                        styles.sideBtn,
                        { opacity: pressed ? 0.6 : 1 },
                    ]}>
                    <Icon name="skip-right" size={rpx(52)} color={fg.primary} />
                </Pressable>
            </View>

            {/* 底栏：循环 / 评论 / 播放列表 */}
            <View style={styles.bottomRow}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="循环模式"
                    onPress={toggleRepeat}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                    <Icon
                        name={repeatModeConst[repeatMode].icon}
                        size={rpx(40)}
                        color={fg.primary}
                    />
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="评论"
                    onPress={openComment}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                    <Text style={[styles.commentText, { color: fg.secondary }]}>
                        {t("common.comment")}
                    </Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放列表"
                    onPress={() => showPanel("PlayList")}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                    <Icon
                        name="playlist"
                        size={rpx(40)}
                        color={fg.primary}
                    />
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        paddingBottom: rpx(16),
    },
    controls: {
        width: "100%",
        height: rpx(160),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: rpx(80),
    },
    sideBtn: {
        width: rpx(110),
        height: rpx(110),
        alignItems: "center",
        justifyContent: "center",
    },
    mainBtn: {
        width: rpx(150),
        height: rpx(150),
        borderRadius: rpx(75),
        alignItems: "center",
        justifyContent: "center",
        marginHorizontal: rpx(40),
        shadowColor: "rgba(0,0,0,0.1)",
        shadowOffset: { width: 0, height: rpx(6) },
        shadowOpacity: 1,
        shadowRadius: rpx(16),
        elevation: 4,
    },
    bottomRow: {
        width: "100%",
        height: rpx(72),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: rpx(64),
        marginTop: rpx(4),
    },
    commentText: {
        fontSize: rpx(24),
        includeFontPadding: false,
    },
});
