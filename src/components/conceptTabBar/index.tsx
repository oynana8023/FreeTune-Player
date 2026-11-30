import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import Icon from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useCurrentMusic } from "@/core/trackPlayer";
import rpx from "@/utils/rpx";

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
                            opacity: pressed ? 0.85 : 1,
                        },
                    ]}>
                    {currentMusic?.artwork ? (
                        <Image
                            source={{ uri: currentMusic.artwork }}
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
        marginTop: rpx(4),
    },
    itemTextActive: {
        fontWeight: "600",
    },
    centerSlot: {
        width: rpx(140),
        alignItems: "center",
        justifyContent: "center",
    },
    disc: {
        width: rpx(96),
        height: rpx(96),
        borderRadius: rpx(48),
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
    },
    discImage: {
        width: "100%",
        height: "100%",
    },
});
