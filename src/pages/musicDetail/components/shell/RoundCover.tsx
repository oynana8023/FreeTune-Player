import React, { useState } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { showPanel } from "@/components/panels/usePanel";
import { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import rpx from "@/utils/rpx";
import Vinyl from "../content/albumCover/vinyl";

interface IProps {
    /** 点封面：单栏进歌词页，双栏由上层决定 */
    onPress?: () => void;
}

/**
 * 播放页主视觉：暖阳黑胶唱片
 *
 * 回归本项目自己的视觉语言——会旋转的深棕黑胶唱片 + 圆形封面标签 + 唱臂，
 * 不再用照抄效果图的「白色圆环 + 方形封面」（在真机上封面加载不出来就是灰方块）。
 * 尺寸按容器实测自适应（折叠/平板分栏也能收拢）。
 */
export default function RoundCover(props: IProps) {
    const { onPress } = props;
    const musicItem = useCurrentMusic();
    const musicState = useMusicState();
    const [containerSize, setContainerSize] = useState(0);

    const onLayout = (evt: LayoutChangeEvent) => {
        const { width, height } = evt.nativeEvent.layout;
        const size = Math.min(width, height);
        if (size > 0) {
            setContainerSize(size);
        }
    };

    // 给唱臂留右侧溢出空间，取容器较短边 × 0.82
    const discSize = containerSize > 0 ? containerSize * 0.82 : rpx(480);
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
        <View style={styles.container} onLayout={onLayout}>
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
