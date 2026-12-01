import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import rpx from "@/utils/rpx";

interface IProps {
    /** 封面直径 */
    size: number;
    artwork?: string;
    /** 是否随播放旋转 */
    spinning: boolean;
    /** 切歌时重置角度 */
    resetKey?: string;
}

/**
 * 播放页主视觉：旋转的圆形封面（暖阳主题）
 *
 * 关键修复（真机中间空白）：之前把 FastImage 放进带 transform 的 Animated.View、
 * 又用 absoluteFillObject，Android 的 react-native-fast-image 在该组合下不渲染。
 * 现在 FastImage 直接给明确的 width/height/borderRadius 并带兜底背景色，
 * 旋转动画作用在外层 Animated.View 上，图片节点本身结构最简单，确保真机显示。
 */
export default function Vinyl({ size, artwork, spinning, resetKey }: IProps) {
    const palette = useConceptPalette();
    const rotateValue = useRef(new Animated.Value(0)).current;
    const animationRef = useRef<Animated.CompositeAnimation | null>(null);

    useEffect(() => {
        rotateValue.setValue(0);
    }, [resetKey, rotateValue]);

    useEffect(() => {
        if (!spinning) {
            animationRef.current?.stop();
            return;
        }
        const animation = Animated.loop(
            Animated.timing(rotateValue, {
                toValue: 1,
                duration: 30000,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
        );
        animationRef.current = animation;
        animation.start();
        return () => {
            animation.stop();
        };
    }, [spinning, rotateValue]);

    const rotate = rotateValue.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "360deg"],
    });

    const safeSize = size > 0 ? size : rpx(400);

    return (
        <Animated.View
            style={[
                styles.wrapper,
                {
                    width: safeSize,
                    height: safeSize,
                    borderRadius: safeSize / 2,
                    transform: [{ rotate }],
                },
            ]}>
            <FastImage
                style={{
                    width: safeSize,
                    height: safeSize,
                    borderRadius: safeSize / 2,
                    backgroundColor: palette.surfaceMuted,
                }}
                source={artwork}
                placeholderSource={ImgAsset.albumDefault}
            />
            {/* 暖阳描边圆环，叠在封面上 */}
            <View
                pointerEvents="none"
                style={[
                    styles.ring,
                    {
                        width: safeSize,
                        height: safeSize,
                        borderRadius: safeSize / 2,
                        borderColor: palette.surface,
                    },
                ]}
            />
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    ring: {
        position: "absolute",
        top: 0,
        left: 0,
        borderWidth: rpx(5),
    },
});
