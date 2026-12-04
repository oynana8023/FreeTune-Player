import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";

import Icon from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useCurrentMusic } from "@/core/trackPlayer";
import { sanitizeImageUri } from "@/core/trackPlayer/sourceResolver";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";

export type TConceptTab = "discover" | "mine";

interface IProps {
    tab: TConceptTab;
    onChange: (tab: TConceptTab) => void;
    /** 中间唱片按钮：打开播放页 */
    onPlayPress: () => void;
}

/**
 * 底部导航（概念版结构）：发现 / 唱片 / 我的。
 * 上游 MusicFree 没有底部 Tab，全靠抽屉，这里补上主结构。
 */
export default function ConceptTabBar({ tab, onChange, onPlayPress }: IProps) {
    const palette = useConceptPalette();
    const currentMusic = useCurrentMusic();
    // 渲染层最后一道防线：原生 <Image> 的 uri 必须是合法字符串，否则 UI 线程直接闪退
    const safeArtwork = sanitizeImageUri(currentMusic?.artwork);

    const renderItem = (
        key: TConceptTab,
        label: string,
        icon: "home-outline" | "user",
    ) => {
        const active = tab === key;
        const color = active ? palette.accent : palette.textTertiary;
        return (
            <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={label}
                onPress={() => onChange(key)}
                style={styles.item}>
                <Icon name={icon} size={rpx(44)} color={color} />
                <Text
                    style={[
                        styles.itemText,
                        { color },
                        active ? styles.itemTextActive : null,
                    ]}>
                    {label}
                </Text>
            </Pressable>
        );
    };

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: palette.tabBarBg,
                    borderTopColor: palette.divider,
                },
            ]}>
            {renderItem("discover", "发现", "home-outline")}

            <View style={styles.centerSlot}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="打开播放页"
                    onPress={onPlayPress}
                    style={({ pressed }) => [
                        styles.disc,
                        {
                            backgroundColor: palette.accent,
                            shadowColor: palette.accent,
                            borderColor: palette.tabBarBg,
                            opacity: pressed ? 0.85 : 1,
                        },
                    ]}>
                    {safeArtwork ? (
                        <Image
                            source={{ uri: safeArtwork }}
                            style={styles.discImage}
                        />
                    ) : (
                        <Icon
                            name="musical-note"
                            size={rpx(40)}
                            color={palette.onAccent}
                        />
                    )}
                </Pressable>
            </View>

            {renderItem("mine", "我的", "user")}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        height: rpx(104),
        flexDirection: "row",
        alignItems: "center",
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: rpx(24),
    },
    item: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    itemText: {
        fontSize: rpx(20),
        marginTop: rpx(6),
    },
    itemTextActive: {
        fontWeight: "600",
    },
    centerSlot: {
        width: rpx(150),
        alignItems: "center",
        justifyContent: "center",
        // 唱片向上凸出，形成概念版的悬浮主按钮
        marginTop: -rpx(34),
    },
    disc: {
        width: rpx(104),
        height: rpx(104),
        borderRadius: rpx(52),
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        borderWidth: rpx(6),
        shadowOffset: { width: 0, height: rpx(8) },
        shadowOpacity: 0.32,
        shadowRadius: rpx(18),
        elevation: 12,
    },
    discImage: {
        width: "100%",
        height: "100%",
    },
});
