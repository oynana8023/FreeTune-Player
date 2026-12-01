import React from "react";
import { StatusBar, StatusBarProps, View } from "react-native";
import { useConceptPalette } from "@/constants/conceptTokens";

interface IStatusBarProps extends StatusBarProps {}

export default function (props: IStatusBarProps) {
    const palette = useConceptPalette();
    const { backgroundColor, barStyle } = props;

    return (
        <>
            <StatusBar
                backgroundColor={"rgba(0,0,0,0)"}
                barStyle={barStyle ?? "light-content"}
            />
            <View
                style={{
                    zIndex: 10000,
                    position: "absolute",
                    top: 0,
                    // 暖阳：默认用渐变顶色，与 AppBar / ConceptBackground 无缝衔接
                    backgroundColor: backgroundColor ?? palette.gradient[0],
                    width: "100%",
                    height: StatusBar.currentHeight,
                }}
            />
        </>
    );
}
