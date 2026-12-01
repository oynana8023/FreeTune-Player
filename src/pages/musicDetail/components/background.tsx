import React, { useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";

import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import Theme from "@/core/theme";
import { useCurrentMusic } from "@/core/trackPlayer";

/**
 * 播放页背景：封面高斯模糊 + 蒙层。
 *
 * 概念版是「浅色渐变 + 封面取色」的通透感，上游是黑底 + 50% 模糊，
 * 观感偏暗、偏旧。这里按亮/暗两套处理：
 * - 亮色：白底 + 模糊封面 + 白色薄纱，得到柔和的浅色渐变
 * - 暗色：保持深色，避免夜间刺眼
 *
 * 不引入取色库（会增大包体且需要原生支持），用「模糊 + 蒙层」逼近同一观感。
 */
export default function Background() {
    const musicItem = useCurrentMusic();
    const theme = Theme.useTheme();
    const palette = useConceptPalette();
    const dark = theme.dark;

    const artworkSource = useMemo(() => {
        if (!musicItem?.artwork) {
            return ImgAsset.albumDefault;
        }
        if (typeof musicItem.artwork === "string") {
            return { uri: musicItem.artwork };
        }
        return musicItem.artwork;
    }, [musicItem?.artwork]);

    return (
        <>
            <View
                style={[
                    styles.background,
                    { backgroundColor: dark ? "#211915" : "#FBF6EF" },
                ]}
            />
            <Image
                style={[styles.blur, { opacity: dark ? 0.5 : 0.58 }]}
                blurRadius={dark ? 50 : 64}
                source={artworkSource}
            />
            <View
                style={[
                    styles.veil,
                    {
                        backgroundColor: palette.veilTop,
                    },
                ]}
            />
        </>
    );
}

const styles = StyleSheet.create({
    background: {
        ...StyleSheet.absoluteFillObject,
    },
    blur: {
        ...StyleSheet.absoluteFillObject,
    },
    veil: {
        ...StyleSheet.absoluteFillObject,
    },
});
