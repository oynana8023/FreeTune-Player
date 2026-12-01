import React, { useState } from "react";
import rpx from "@/utils/rpx";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
    useCurrentMusic,
    useMusicState,
} from "@/core/trackPlayer";
import { musicIsPaused } from "@/utils/trackUtils";
import globalStyle from "@/constants/globalStyle";
import { LayoutChangeEvent, View } from "react-native";
import Operations from "./operations";
import Vinyl from "./vinyl";
import { showPanel } from "@/components/panels/usePanel.ts";

interface IProps {
    /** 点唱片：单栏跳独立歌词页，双栏由上层决定是否切换 */
    onDiscPress?: () => void;
}

export default function AlbumCover(props: IProps) {
    const { onDiscPress } = props;

    const musicItem = useCurrentMusic();
    const musicState = useMusicState();

    /*
     * 唱片尺寸自适应容器：
     * 原实现写死 rpx(500)/rpx(260)，折叠内屏/平板分栏后左栏仅剩半屏宽，
     * 固定尺寸会溢出或过小。这里改为「取容器实测尺寸的较短边 × 比例」，
     * 既在单栏竖屏保持大唱片观感，又能在双栏/小屏外屏自动收拢。
     * 用 onLayout 实测，天然响应折叠展开与分屏缩放。
     */
    const [containerSize, setContainerSize] = useState<number>(0);

    const onLayout = (evt: LayoutChangeEvent) => {
        const { width, height } = evt.nativeEvent.layout;
        const size = Math.min(width, height);
        if (size > 0) {
            setContainerSize(size);
        }
    };

    // 尚未测量时给一个保守初值，避免首帧跳动过大
    const discSize = containerSize > 0 ? containerSize * 0.86 : rpx(480);

    const longPress = Gesture.LongPress()
        .onStart(() => {
            if (musicItem?.artwork) {
                showPanel("ImageViewer", {
                    url: musicItem.artwork,
                });
            }
        })
        .runOnJS(true);

    const tap = Gesture.Tap()
        .onStart(() => {
            onDiscPress?.();
        })
        .runOnJS(true);

    const combineGesture = Gesture.Race(tap, longPress);

    return (
        <>
            <GestureDetector gesture={combineGesture}>
                <View style={globalStyle.fullCenter} onLayout={onLayout}>
                    <Vinyl
                        size={discSize}
                        artwork={
                            typeof musicItem?.artwork === "string"
                                ? musicItem.artwork
                                : undefined
                        }
                        spinning={!musicIsPaused(musicState)}
                        resetKey={musicItem?.id}
                    />
                </View>
            </GestureDetector>
            <Operations />
        </>
    );
}
