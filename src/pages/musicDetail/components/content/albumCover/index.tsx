import React, { useState } from "react";
import rpx from "@/utils/rpx";
import { ImgAsset } from "@/constants/assetsConst";
import FastImage from "@/components/base/fastImage";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useCurrentMusic } from "@/core/trackPlayer";
import globalStyle from "@/constants/globalStyle";
import { LayoutChangeEvent, View } from "react-native";
import Operations from "./operations";
import { showPanel } from "@/components/panels/usePanel.ts";

interface IProps {
    onTurnPageClick?: () => void;
}

export default function AlbumCover(props: IProps) {
    const { onTurnPageClick } = props;

    const musicItem = useCurrentMusic();

    /*
     * 封面尺寸自适应容器：
     * 原实现写死 rpx(500)/rpx(260)，折叠内屏/平板分栏后左栏仅剩半屏宽，
     * 固定尺寸会溢出或过小。这里改为「取容器实测尺寸的较短边 × 0.82」，
     * 既在单栏竖屏保持大封面观感，又能在双栏/小屏外屏自动收拢。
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
    const coverSize = containerSize > 0 ? containerSize * 0.75 : rpx(460);
    const artworkStyle = {
        width: coverSize,
        height: coverSize,
    };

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
            onTurnPageClick?.();
        })
        .runOnJS(true);

    const combineGesture = Gesture.Race(tap, longPress);

    return (
        <>
            <GestureDetector gesture={combineGesture}>
                <View style={globalStyle.fullCenter} onLayout={onLayout}>
                    <FastImage
                        style={artworkStyle}
                        source={musicItem?.artwork}
                        placeholderSource={ImgAsset.albumDefault}
                    />
                </View>
            </GestureDetector>
            <Operations />
        </>
    );
}
