import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import rpx from "@/utils/rpx";

interface IProps {
    /** 唱片直径 */
    size: number;
    artwork?: string;
    /** 是否随播放旋转 */
    spinning: boolean;
    /** 切歌时重置角度 */
    resetKey?: string;
}

/**
 * 黑胶唱片（概念版的播放页主视觉）
 *
 * 结构：渐变唱片盘 → 同心纹路 → 圆形封面标签 → 中心孔 → 唱臂。
 * 旋转用原生驱动（useNativeDriver），暂停时停在当前角度，不归零。
 * art work 为空时回落到默认封面，不会出现空洞。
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
                duration: 24000,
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

    // 暖阳主题：中心封面占比更大（预览图二的「唱片中心是封面」观感）
    const labelSize = size * 0.64;

    return (
        <View style={{ width: size, height: size }}>
            <Animated.View
                style={[
                    styles.disc,
                    { width: size, height: size, borderRadius: size / 2 },
                    { transform: [{ rotate }] },
                ]}>
                <LinearGradient
                    // 暖棕黑胶：深棕盘面 + 暖光，比冷灰更贴暖阳主题
                    colors={["#4A3529", "#241A14", "#3A2A21"]}
                    style={[
                        styles.discFill,
                        { borderRadius: size / 2 },
                    ]}
                />
                {/* 唱片纹路 */}
                {[0.94, 0.86, 0.78].map(ratio => (
                    <View
                        key={ratio}
                        style={[
                            styles.groove,
                            {
                                width: size * ratio,
                                height: size * ratio,
                                borderRadius: (size * ratio) / 2,
                            },
                        ]}
                    />
                ))}
                {/* 封面标签 */}
                <View
                    style={[
                        styles.label,
                        {
                            width: labelSize,
                            height: labelSize,
                            borderRadius: labelSize / 2,
                        },
                    ]}>
                    <FastImage
                        style={{
                            width: labelSize,
                            height: labelSize,
                            borderRadius: labelSize / 2,
                        }}
                        source={artwork}
                        placeholderSource={ImgAsset.albumDefault}
                    />
                </View>
                {/* 中心孔 */}
                <View
                    style={[
                        styles.hole,
                    ]}
                />
                {/* 盘面高光 */}
                <LinearGradient
                    pointerEvents="none"
                    colors={[
                        "rgba(255,235,210,0.22)",
                        "rgba(255,235,210,0)",
                        "rgba(255,220,190,0.08)",
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[
                        styles.gloss,
                        { borderRadius: size / 2 },
                    ]}
                />
            </Animated.View>

            {/* 唱臂 */}
            <View
                pointerEvents="none"
                style={[styles.armWrapper, { width: size * 0.34 }]}>
                <View
                    style={[
                        styles.armPivot,
                        { backgroundColor: palette.iconButtonBg },
                    ]}
                />
                <View
                    style={styles.arm}
                />
                <View
                    style={styles.armHead}
                />
            </View>
        </View>
    );
}

const ARM_WIDTH = rpx(7);

const styles = StyleSheet.create({
    disc: {
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    discFill: {
        ...StyleSheet.absoluteFillObject,
    },
    groove: {
        position: "absolute",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,233,210,0.10)",
    },
    label: {
        alignItems: "center",
        justifyContent: "center",
        borderWidth: rpx(3),
        borderColor: "rgba(251,230,205,0.55)",
        overflow: "hidden",
    },
    hole: {
        position: "absolute",
        width: rpx(14),
        height: rpx(14),
        borderRadius: rpx(7),
        backgroundColor: "#2A1A12",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,233,210,0.4)",
    },
    gloss: {
        ...StyleSheet.absoluteFillObject,
    },
    armWrapper: {
        position: "absolute",
        right: -rpx(4),
        top: rpx(6),
        height: "70%",
        alignItems: "flex-end",
        transform: [{ rotate: "16deg" }],
    },
    armPivot: {
        width: rpx(40),
        height: rpx(40),
        borderRadius: rpx(20),
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,233,210,0.45)",
    },
    arm: {
        width: ARM_WIDTH,
        flex: 1,
        backgroundColor: "rgba(255,233,210,0.72)",
        borderRadius: ARM_WIDTH / 2,
        marginRight: rpx(16),
        marginTop: -rpx(4),
    },
    armHead: {
        width: rpx(26),
        height: rpx(44),
        backgroundColor: "rgba(255,240,220,0.9)",
        borderRadius: rpx(8),
        marginRight: rpx(4),
        marginTop: -rpx(44),
    },
});
