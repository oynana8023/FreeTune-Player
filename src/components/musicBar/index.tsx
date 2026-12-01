import React, { memo, useEffect, useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { useTheme } from "@react-navigation/native";
import rpx from "@/utils/rpx";
import { tintAlpha, glassAlpha } from "@/constants/uiTokens";
import { useConceptPalette } from "@/constants/conceptTokens";
import { CircularProgressBase } from "react-native-circular-progress-indicator";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { showPanel } from "../panels/usePanel";
import useColors from "@/hooks/useColors";
import IconButton from "../base/iconButton";
import TrackPlayer, { useCurrentMusic, useMusicState, useProgress } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import MusicInfo from "./musicInfo";
import Icon from "@/components/base/icon.tsx";

function CircularPlayBtn() {
    // 底部圆形进度条 1s 刷新即可，减少常驻组件的渲染频率
    const progress = useProgress(1000);
    const musicState = useMusicState();
    const colors = useColors();

    const isPaused = musicIsPaused(musicState);

    return (
        <CircularProgressBase
            activeStrokeWidth={rpx(4)}
            inActiveStrokeWidth={rpx(2)}
            inActiveStrokeOpacity={0.2}
            value={
                progress?.duration
                    ? (100 * progress.position) / progress.duration
                    : 0
            }
            duration={100}
            radius={rpx(36)}
            activeStrokeColor={colors.musicBarText}
            inActiveStrokeColor={colors.textSecondary}>
            <IconButton
                accessibilityLabel={"播放或暂停歌曲"}
                name={isPaused ? "play" : "pause"}
                sizeType={"normal"}
                hitSlop={{
                    top: 10,
                    left: 10,
                    right: 10,
                    bottom: 10,
                }}
                color={colors.musicBarText}
                onPress={async () => {
                    if (isPaused) {
                        await TrackPlayer.play();
                    } else {
                        await TrackPlayer.pause();
                    }
                }}
            />
        </CircularProgressBase>
    );
}
function MusicBar() {
    const musicItem = useCurrentMusic();

    const [showKeyboard, setKeyboardStatus] = useState(false);

    const colors = useColors();
    const palette = useConceptPalette();
    const { dark } = useTheme();
    const safeAreaInsets = useSafeAreaInsets();

    // 概念版玻璃拟态音乐栏：深色用白透、浅色用黑透，透出后方内容
    const glassBg = dark
        ? tintAlpha("#1E1E1E", glassAlpha.strong)
        : tintAlpha("#FFFFFF", glassAlpha.strong);

    useEffect(() => {
        const showSubscription = Keyboard.addListener("keyboardDidShow", () => {
            setKeyboardStatus(true);
        });
        const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
            setKeyboardStatus(false);
        });

        return () => {
            showSubscription.remove();
            hideSubscription.remove();
        };
    }, []);

    return (
        <>
            {musicItem && !showKeyboard && (
                <View
                    style={[
                        style.outer,
                        {
                            paddingLeft: rpx(20),
                            paddingRight: safeAreaInsets.right + rpx(20),
                        },
                    ]}>
                    <View
                        style={[
                            style.wrapper,
                            {
                                backgroundColor: glassBg,
                                borderColor: palette.divider,
                                shadowColor: palette.shadow,
                            },
                        ]}
                        accessible
                        accessibilityLabel={`歌曲: ${musicItem.title} 歌手: ${musicItem.artist}`}>
                        <MusicInfo musicItem={musicItem} />
                        <View style={style.actionGroup}>
                            <CircularPlayBtn />
                            <Icon
                                accessible
                                accessibilityLabel="播放列表"
                                name="playlist"
                                size={rpx(56)}
                                onPress={() => {
                                    showPanel("PlayList");
                                }}
                                color={colors.musicBarText}
                                style={[style.actionIcon]}
                            />
                        </View>
                    </View>
                </View>
            )}
        </>
    );
}

export default memo(MusicBar, () => true);

const style = StyleSheet.create({
    /** 外层留白：让播放条成为悬浮胶囊，而不是贴着屏幕底的色块 */
    outer: {
        width: "100%",
        paddingTop: rpx(6),
        paddingBottom: rpx(10),
    },
    wrapper: {
        width: "100%",
        maxWidth: rpx(1160),
        alignSelf: "center",
        height: rpx(124),
        flexDirection: "row",
        alignItems: "center",
        paddingRight: rpx(24),
        borderRadius: rpx(34),
        borderWidth: StyleSheet.hairlineWidth,
        overflow: "hidden",
        shadowOffset: { width: 0, height: rpx(8) },
        shadowOpacity: 0.16,
        shadowRadius: rpx(22),
        elevation: 10,
    },
    actionGroup: {
        width: rpx(200),
        justifyContent: "flex-end",
        flexDirection: "row",
        alignItems: "center",
    },
    actionIcon: {
        marginLeft: rpx(36),
    },
});
