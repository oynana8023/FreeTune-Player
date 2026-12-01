import React, { useState } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { showPanel } from "@/components/panels/usePanel";
import { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import rpx from "@/utils/rpx";

interface IProps {
    /** 点封面：单栏进歌词页，双栏由上层决定 */
    onPress?: () => void;
}

/**
 * 新布局的圆形封面（替代黑胶唱片）
 *
 * 效果图是一张大圆形封面 + 白色圆环边框 + 柔和光晕，
 * 暂停时封面轻微缩小，播放时恢复，营造呼吸感。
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

    const discSize = containerSize > 0 ? containerSize * 0.9 : rpx(560);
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
                <View
                    style={[
                        styles.ring,
                        {
                            width: discSize,
                            height: discSize,
                            borderRadius: discSize / 2,
                            transform: [{ scale: paused ? 0.94 : 1 }],
                        },
                    ]}>
                    <View
                        style={[
                            styles.inner,
                            {
                                width: discSize - rpx(20),
                                height: discSize - rpx(20),
                                borderRadius: (discSize - rpx(20)) / 2,
                            },
                        ]}>
                        <FastImage
                            style={styles.artwork}
                            source={artwork}
                            placeholderSource={ImgAsset.albumDefault}
                        />
                    </View>
                </View>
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
    ring: {
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
        shadowColor: "rgba(120,80,55,0.22)",
        shadowOffset: { width: 0, height: rpx(14) },
        shadowOpacity: 1,
        shadowRadius: rpx(30),
        elevation: 8,
    },
    inner: {
        overflow: "hidden",
        backgroundColor: "#F7EDE1",
    },
    artwork: {
        width: "100%",
        height: "100%",
    },
});
