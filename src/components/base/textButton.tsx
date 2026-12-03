import React from "react";
import { Pressable } from "react-native";
import ThemeText from "./themeText";
import rpx from "@/utils/rpx";
import { CustomizedColors } from "@/hooks/useColors";

interface IButtonProps {
    withHorizontalPadding?: boolean;
    style?: any;
    hitSlop?: number;
    children: string;
    fontColor?: keyof CustomizedColors;
    onPress?: () => void;
}
export default function (props: IButtonProps) {
    const { children, onPress, fontColor, hitSlop, withHorizontalPadding } =
        props;
    return (
        <Pressable
            {...props}
            style={({ pressed }) => [
                withHorizontalPadding
                    ? {
                        paddingHorizontal: rpx(24),
                    }
                    : null,
                props.style,
                { opacity: pressed ? 0.6 : 1 },
            ]}
            hitSlop={hitSlop ?? (withHorizontalPadding ? 0 : rpx(28))}
            onPress={onPress}
            accessibilityRole="button"
            accessible
            accessibilityLabel={children}>
            <ThemeText fontColor={fontColor}>{children}</ThemeText>
        </Pressable>
    );
}
