import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import Icon from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import rpx from "@/utils/rpx";

/**
 * 首页黄昏 Banner（暖阳主题）
 *
 * 对应设计稿顶部的暖色渐变头图：远天蓝 → 霞光粉 → 暖橙 → 奶白。
 * 用 LinearGradient + 纯矢量山脊/落日，不依赖任何外链图片，无版权风险。
 * 点击整张卡进入「推荐歌单」——有插件时是真实推荐，无插件时该页有空态引导。
 */
export default function Banner() {
    const palette = useConceptPalette();
    const navigate = useNavigate();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="推荐歌单"
            onPress={() => navigate(ROUTE_PATH.RECOMMEND_SHEETS)}
            style={({ pressed }) => [
                styles.wrapper,
                { opacity: pressed ? 0.9 : 1 },
            ]}>
            <LinearGradient
                colors={palette.banner as unknown as string[]}
                locations={[0, 0.42, 0.74, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.15, y: 1 }}
                style={styles.banner}>
                {/* 落日 */}
                <View style={styles.sun} />
                {/* 远山剪影（两层） */}
                <View style={[styles.hill, styles.hillBack]} />
                <View style={[styles.hill, styles.hillFront]} />

                <View style={styles.copy}>
                    <View style={styles.kicker}>
                        <Icon
                            name="fire"
                            size={rpx(24)}
                            color="rgba(255,255,255,0.95)"
                        />
                        <Text style={styles.kickerText}>为你推荐</Text>
                    </View>
                    <Text style={styles.title}>听见好时光</Text>
                    <Text style={styles.sub}>每天一点新旋律，治愈此刻的心情</Text>
                    <View style={styles.cta}>
                        <Text style={styles.ctaText}>去看看</Text>
                        <Icon
                            name="play"
                            size={rpx(22)}
                            color="#C75F38"
                        />
                    </View>
                </View>
            </LinearGradient>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        paddingHorizontal: rpx(32),
        marginTop: rpx(8),
    },
    banner: {
        height: rpx(300),
        borderRadius: rpx(32),
        overflow: "hidden",
    },
    sun: {
        position: "absolute",
        right: rpx(64),
        top: rpx(56),
        width: rpx(96),
        height: rpx(96),
        borderRadius: rpx(48),
        backgroundColor: "rgba(255,246,228,0.92)",
    },
    hill: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
    },
    hillBack: {
        height: rpx(110),
        backgroundColor: "rgba(214,138,120,0.55)",
        borderTopLeftRadius: rpx(160),
        borderTopRightRadius: rpx(220),
        transform: [{ rotate: "-4deg" }],
    },
    hillFront: {
        height: rpx(76),
        backgroundColor: "rgba(178,104,92,0.6)",
        borderTopLeftRadius: rpx(200),
        borderTopRightRadius: rpx(140),
        transform: [{ rotate: "3deg" }],
    },
    copy: {
        padding: rpx(30),
    },
    kicker: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        paddingHorizontal: rpx(14),
        paddingVertical: rpx(6),
        borderRadius: rpx(20),
        backgroundColor: "rgba(255,255,255,0.24)",
    },
    kickerText: {
        color: "#FFFFFF",
        fontSize: rpx(20),
        fontWeight: "600",
        marginLeft: rpx(6),
    },
    title: {
        color: "#FFFFFF",
        fontSize: rpx(46),
        fontWeight: "800",
        marginTop: rpx(18),
        textShadowColor: "rgba(120,70,50,0.28)",
        textShadowOffset: { width: 0, height: rpx(2) },
        textShadowRadius: rpx(6),
    },
    sub: {
        color: "rgba(255,255,255,0.92)",
        fontSize: rpx(22),
        marginTop: rpx(8),
    },
    cta: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        marginTop: rpx(20),
        paddingHorizontal: rpx(20),
        paddingVertical: rpx(10),
        borderRadius: rpx(24),
        backgroundColor: "rgba(255,255,255,0.94)",
    },
    ctaText: {
        color: "#C75F38",
        fontSize: rpx(22),
        fontWeight: "700",
        marginRight: rpx(8),
    },
});
