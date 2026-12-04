import React from "react";
import { ColorKey, colorMap, iconSizeConst } from "@/constants/uiConst";
import { TapGestureHandler } from "react-native-gesture-handler";
import { Pressable, StyleSheet, View } from "react-native";
import useColors from "@/hooks/useColors";
import { SvgProps } from "react-native-svg";
import Icon, { IIconName } from "@/components/base/icon.tsx";

interface IIconButtonProps extends SvgProps {
    name: IIconName;
    style?: SvgProps["style"];
    sizeType?: keyof typeof iconSizeConst;
    /** 固定像素尺寸：传入后忽略 sizeType，用于宽屏极窄顶栏（避免 rpx 被短边放大撑高） */
    fixedSize?: number;
    fontColor?: ColorKey;
    color?: string;
    onPress?: () => void;
    accessibilityLabel?: string;
    disabled?: boolean;
}
export function IconButtonWithGesture(props: IIconButtonProps) {
    const {
        name,
        sizeType: size = "normal",
        fontColor = "normal",
        onPress,
        style,
        accessibilityLabel,
    } = props;
    const colors = useColors();
    const textSize = iconSizeConst[size];
    const color = colors[colorMap[fontColor]];
    return (
        <TapGestureHandler onActivated={onPress}>
            <View>
                <Icon
                    accessible
                    accessibilityLabel={accessibilityLabel}
                    name={name}
                    color={color}
                    style={[{ minWidth: textSize }, styles.textCenter, style]}
                    size={textSize}
                />
            </View>
        </TapGestureHandler>
    );
}

export default function IconButton(props: IIconButtonProps) {
    const {
        sizeType = "normal",
        fixedSize,
        fontColor = "normal",
        style,
        color,
        onPress,
        accessibilityLabel,
        disabled,
        hitSlop,
        ...iconProps
    } = props;
    const colors = useColors();
    const size = fixedSize ?? iconSizeConst[sizeType];

    const iconNode = (
        <Icon
            {...iconProps}
            color={color ?? colors[colorMap[fontColor]]}
            style={[{ minWidth: size }, styles.textCenter, style]}
            size={size}
        />
    );

    // 无点击行为时保持原样（纯展示图标），避免多余的可点击容器影响布局
    if (!onPress) {
        return iconNode;
    }

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled: !!disabled }}
            disabled={disabled}
            hitSlop={hitSlop ?? { top: 8, bottom: 8, left: 8, right: 8 }}
            style={({ pressed }) => [
                styles.pressable,
                { opacity: pressed || disabled ? 0.5 : 1 },
            ]}
            onPress={onPress}>
            {iconNode}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    textCenter: {
        height: "100%",
        textAlignVertical: "center",
    },
    pressable: {
        alignSelf: "flex-start",
    },
});
