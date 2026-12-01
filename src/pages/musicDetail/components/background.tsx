import React from "react";
import { StyleSheet } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import { useConceptPalette } from "@/constants/conceptTokens";

/**
 * 播放页 / 歌词页背景：暖阳主题渐变
 *
 * 之前用「封面高斯模糊 + 蒙层」，在真机上取色后整屏偏灰褐/土黄，
 * 和奶油白 + 杏橙的暖阳主题割裂。改为直接用暖阳 gradient token：
 * - 亮色：奶油白 → 浅杏 → 暖白
 * - 暗色：深暖棕渐变（由 useConceptPalette 自动切换）
 * 前景色（usePlayerForeground）本就取暖阳 token，背景统一后整套一致。
 */
export default function Background() {
    const palette = useConceptPalette();

    return (
        <LinearGradient
            style={StyleSheet.absoluteFillObject}
            colors={palette.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
        />
    );
}
