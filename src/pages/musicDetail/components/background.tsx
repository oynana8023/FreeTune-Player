import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import FastImage from "@/components/base/fastImage";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useCurrentMusic } from "@/core/trackPlayer";

/**
 * 播放页 / 歌词页背景：当前歌曲封面的「朦胧玻璃」背景
 *
 * 设计取舍：
 * - 底层：暖阳渐变 token 打底，保证无封面/加载中时仍是完整主题色。
 * - 中层：当前歌曲封面铺满整屏并放大 1.25 倍，压到较低不透明度，
 *   只作为「若隐若现的点缀」，不与前景歌词/控件争夺注意力。
 * - 上层：暖阳渐变蒙层（主题色 → 半透明 → 主题色），既做「玻璃雾面」
 *   观感，又压掉封面的高饱和与灰褐感，保证暖阳主题一致、文字清晰。
 *
 * 不用原生高斯模糊库：避免引入原生依赖的构建/兼容风险；用「放大 +
 * 低透明度 + 渐变蒙层」在视觉上得到同样的朦胧点缀效果，且真机表现稳定。
 */
export default function Background() {
    const palette = useConceptPalette();
    const musicItem = useCurrentMusic();

    const artwork = useMemo(
        () =>
            typeof musicItem?.artwork === "string" && musicItem.artwork.length
                ? musicItem.artwork
                : undefined,
        [musicItem?.artwork],
    );

    // 暗色主题用更深的蒙层、亮色主题用偏奶油白的蒙层，前景对比度都够
    const veilColors = palette.gradient;
    const veilLocations = [0, 0.5, 1];

    return (
        <View style={StyleSheet.absoluteFillObject}>
            {/* 1. 暖阳渐变打底（无封面时就是完整主题背景） */}
            <LinearGradient
                style={StyleSheet.absoluteFillObject}
                colors={veilColors}
                locations={veilLocations}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
            />

            {/* 2. 当前封面：放大 + 低透明度，朦胧点缀 */}
            {artwork ? (
                <View style={styles.artworkWrap} pointerEvents="none">
                    <FastImage source={artwork} style={styles.artwork} />
                </View>
            ) : null}

            {/* 3. 玻璃雾面蒙层：压住封面饱和度，保证文字可读、主题统一 */}
            <LinearGradient
                style={StyleSheet.absoluteFillObject}
                colors={[
                    veilColors[0] + "C4",
                    veilColors[1] + "8F",
                    veilColors[2] + "D6",
                ]}
                locations={[0, 0.5, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                pointerEvents="none"
            />
        </View>
    );
}

const styles = StyleSheet.create({
    // 让封面能放大而不露边：容器裁剪，图片本身放大并居中
    artworkWrap: {
        ...StyleSheet.absoluteFillObject,
        overflow: "hidden",
        opacity: 0.32,
    },
    artwork: {
        position: "absolute",
        top: "-12%",
        left: "-12%",
        width: "124%",
        height: "124%",
    },
});
