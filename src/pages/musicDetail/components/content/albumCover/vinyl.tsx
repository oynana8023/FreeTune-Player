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
 * 之前用「黑胶唱片 + 唱臂 + 纹路 + 中心孔」，真机上深棕盘面和背景糊在一起，
 * 只剩唱臂的白色小方块露出来，被用户当成"奇怪的标志"，封面本身反而看不清。
 * 这里回归本质：一个干净的圆形封面——真实 artwork 裁成圆、暖阳描边、缓慢旋转，
 * 不再堆唱臂/纹路/孔洞等装饰。点击跳歌词页由外层 RoundCover 处理。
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

    return (
        <View style={{ width: size, height: size }}>
            {/* 暖阳描边圆环 */}
            <View
                style={[
                    styles.ring,
                    {
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        borderColor: palette.surface,
                    },
                ]}>
                <Animated.View
                    style={[
                        styles.cover,
                        {
                            width: size,
                            height: size,
                            borderRadius: size / 2,
                            transform: [{ rotate }],
                        },
                    ]}>
                    <FastImage
                        style={StyleSheet.absoluteFillObject}
                        source={artwork}
                        placeholderSource={ImgAsset.albumDefault}
                    />
                </Animated.View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    ring: {
        alignItems: "center",
        justifyContent: "center",
        borderWidth: rpx(6),
        overflow: "hidden",
    },
    cover: {
        overflow: "hidden",
    },
});
