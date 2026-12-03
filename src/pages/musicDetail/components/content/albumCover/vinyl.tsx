import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import {
    Circle,
    Defs,
    RadialGradient,
    Stop,
    Svg,
} from "react-native-svg";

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
 *
 * 边缘羽化（2026-12-03）：删掉原来那圈生硬的纯白描边，改用一层「径向渐变蒙层」
 * 从封面内 78% 开始、到边缘逐渐过渡到背景暖色，把封面与背景的硬切线柔化掉，
 * 看起来像自然渐隐而非贴了一个白色相框。渐变是静态的（不随封面旋转），
 * 且径向对称，旋转时观感一致。
 */
export default function Vinyl({ size, artwork, spinning, resetKey }: IProps) {
    const palette = useConceptPalette();
    const rotateValue = useRef(new Animated.Value(0)).current;
    const animationRef = useRef<Animated.CompositeAnimation | null>(null);
    // 每个实例一个稳定的渐变 id，避免同页多实例时 url(#id) 冲突
    const featherId = useRef(`coverFeather_${Math.random().toString(36).slice(2)}`).current;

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
    const half = safeSize / 2;
    // 背景暖色（渐变中段），用来把封面边缘渐渐融进氛围背景
    const edgeColor = palette.gradient[1];

    return (
        <View style={[styles.root, { width: safeSize, height: safeSize }]}>
            <Animated.View
                style={[
                    styles.wrapper,
                    {
                        width: safeSize,
                        height: safeSize,
                        borderRadius: half,
                        transform: [{ rotate }],
                    },
                ]}>
                <FastImage
                    style={{
                        width: safeSize,
                        height: safeSize,
                        borderRadius: half,
                        backgroundColor: palette.surfaceMuted,
                    }}
                    source={artwork}
                    placeholderSource={ImgAsset.albumDefault}
                />
            </Animated.View>

            {/* 羽化蒙层：中心完全透明（露出封面），越靠边缘越融向背景色 */}
            <Svg
                width={safeSize}
                height={safeSize}
                style={StyleSheet.absoluteFillObject}
                pointerEvents="none">
                <Defs>
                    <RadialGradient id={featherId} cx="50%" cy="50%" r="50%">
                        <Stop offset="78%" stopColor={edgeColor} stopOpacity="0" />
                        <Stop offset="91%" stopColor={edgeColor} stopOpacity="0.4" />
                        <Stop offset="100%" stopColor={edgeColor} stopOpacity="0.92" />
                    </RadialGradient>
                </Defs>
                <Circle
                    cx={half}
                    cy={half}
                    r={half}
                    fill={`url(#${featherId})`}
                />
            </Svg>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        alignItems: "center",
        justifyContent: "center",
    },
    wrapper: {
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
});
