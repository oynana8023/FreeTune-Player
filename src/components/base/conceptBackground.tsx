import React from "react";
import { StyleSheet } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import { useConceptPalette } from "@/constants/conceptTokens";

interface IProps {
    /**
     * 渐变占屏幕高度的比例（0~1）。
     * 概念版的渐变只在顶部一段，向下逐渐融进纯白，滚动时不跟着内容走。
     */
    ratio?: number;
}

/**
 * 概念版页面底色：顶部浅蓝渐变 → 纯色。
 * 绝对定位铺满父容器，放在内容之下即可，不拦截手势。
 */
export default function ConceptBackground({ ratio = 0.42 }: IProps) {
    const palette = useConceptPalette();

    return (
        <LinearGradient
            pointerEvents="none"
            colors={palette.gradient as unknown as string[]}
            locations={[0, ratio, 1]}
            style={StyleSheet.absoluteFill}
        />
    );
}
