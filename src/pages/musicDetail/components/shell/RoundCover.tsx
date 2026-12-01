import React from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { showPanel } from "@/components/panels/usePanel";
import { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import { getWindowSize } from "@/utils/rpx";
import Vinyl from "../content/albumCover/vinyl";

interface IProps {
    /** 点封面：单栏进歌词页，双栏由上层决定 */
    onPress?: () => void;
}

/**
 * 播放页主视觉：旋转的圆形封面（暖阳主题）
 *
 * 直径直接用屏幕短边算固定值，不再依赖 onLayout 测容器（某些布局下会测到 0，
 * 导致封面完全不显示）。点击进歌词页，长按看大图。
 */
export default function RoundCover(props: IProps) {
    const { onPress } = props;
    const musicItem = useCurrentMusic();
    const musicState = useMusicState();

    const { width, height } = getWindowSize();
    const discSize = Math.min(width, height) * 0.66;
    const paused = musicIsPaused(musicState);

    const artwork =
        typeof musicItem?.artwork === "string" ? musicItem.artwork : undefined;

    const tap = Gesture.Tap().onStart(() => onPress?.()).runOnJS(true);
    const longPress = Gesture.LongPress()
        .onStart(() => {
            if (artwork) {
                showPanel("ImageViewer", { url: artwork });
            }
        })
        .runOnJS(true);

    return (
        <View style={styles.container}>
            <GestureDetector gesture={Gesture.Race(tap, longPress)}>
                <Vinyl
                    size={discSize}
                    artwork={artwork}
                    spinning={!paused}
                    resetKey={musicItem?.id}
                />
            </GestureDetector>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
    },
});
