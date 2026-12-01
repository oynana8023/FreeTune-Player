import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import Icon, { IIconName } from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import rpx from "@/utils/rpx";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";

export interface ISideAction {
    key: string;
    icon: IIconName;
    label: string;
    color?: string;
    onPress: () => void;
}

/**
 * 播放器右侧竖排圆形按钮组
 *
 * 效果图里按钮悬浮在封面右侧，玻璃圆盘 + 主题色图标。
 * 播放页传 4 个（音效/点赞/喜欢/更多），歌词页传 2 个（设置/歌词）。
 */
export default function SideActions({ actions }: { actions: ISideAction[] }) {
    const fg = usePlayerForeground();
    const palette = useConceptPalette();

    return (
        <View style={styles.group}>
            {actions.map(action => (
                <Pressable
                    key={action.key}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    onPress={action.onPress}
                    style={({ pressed }) => [
                        styles.btn,
                        {
                            backgroundColor: palette.iconButtonBg,
                            opacity: pressed ? 0.6 : 1,
                        },
                    ]}>
                    <Icon
                        name={action.icon}
                        size={rpx(40)}
                        color={action.color ?? fg.primary}
                    />
                </Pressable>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    group: {
        justifyContent: "center",
        alignItems: "center",
    },
    btn: {
        width: rpx(92),
        height: rpx(92),
        borderRadius: rpx(46),
        alignItems: "center",
        justifyContent: "center",
        marginBottom: rpx(24),
        shadowColor: "rgba(0,0,0,0.08)",
        shadowOffset: { width: 0, height: rpx(4) },
        shadowOpacity: 1,
        shadowRadius: rpx(12),
        elevation: 3,
    },
});
