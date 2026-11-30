import repeatModeConst from "@/constants/repeatModeConst";
import rpx from "@/utils/rpx";
import React from "react";
import { InteractionManager, StyleSheet, View } from "react-native";

import Icon from "@/components/base/icon.tsx";
import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer, { useMusicState, useRepeatMode } from "@/core/trackPlayer";
import { useDualPane } from "@/hooks/useOrientation";
import { glassAlpha, radius } from "@/constants/uiTokens";
import delay from "@/utils/delay";
import { musicIsPaused } from "@/utils/trackUtils";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";

export default function () {
    const fg = usePlayerForeground();
    const repeatMode = useRepeatMode();
    const musicState = useMusicState();
    // 双栏（折叠内屏 / 平板 / 分屏）时左栏只有半屏宽，
    // 5 个按钮若沿用单栏尺寸会挤在一起，这里整体收紧。
    const dualPane = useDualPane();

    const sideSize = dualPane ? rpx(44) : rpx(56);
    const mainSize = dualPane ? rpx(76) : rpx(96);
    const glassSize = dualPane ? rpx(104) : rpx(128);

    return (
        <View style={[style.wrapper, dualPane && style.wrapperDualPane]}>
            <Icon
                color={fg.primary}
                name={repeatModeConst[repeatMode].icon}
                size={sideSize}
                onPress={async () => {
                    InteractionManager.runAfterInteractions(async () => {
                        await delay(20, false);
                        TrackPlayer.toggleRepeatMode();
                    });
                }}
            />
            <Icon
                color={fg.primary}
                name={"skip-left"}
                size={sideSize}
                onPress={() => {
                    TrackPlayer.skipToPrevious();
                }}
            />
            {/* 主播放按钮：玻璃圆盘，在模糊封面背景上形成通透层次（概念版风格） */}
            <View
                style={[
                    style.glassDisc,
                    {
                        width: glassSize,
                        height: glassSize,
                        borderRadius: glassSize / 2,
                    },
                ]}>
                <Icon
                    color={fg.primary}
                    name={musicIsPaused(musicState) ? "play" : "pause"}
                    size={mainSize}
                    onPress={() => {
                        if (musicIsPaused(musicState)) {
                            TrackPlayer.play();
                        } else {
                            TrackPlayer.pause();
                        }
                    }}
                />
            </View>
            <Icon
                color={fg.primary}
                name={"skip-right"}
                size={sideSize}
                onPress={() => {
                    TrackPlayer.skipToNext();
                }}
            />
            <Icon
                color={fg.primary}
                name={"playlist"}
                size={sideSize}
                onPress={() => {
                    showPanel("PlayList");
                }}
            />
        </View>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        marginTop: rpx(36),
        height: rpx(100),
        flexDirection: "row",
        justifyContent: "space-around",
        alignItems: "center",
    },
    wrapperDualPane: {
        marginTop: rpx(16),
        height: rpx(96),
    },
    glassDisc: {
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: `rgba(255,255,255,${glassAlpha.soft})`,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,255,255,0.32)",
        borderRadius: radius.pill,
    },
});
