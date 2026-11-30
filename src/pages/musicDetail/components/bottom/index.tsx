import React from "react";
import { StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import SeekBar from "./seekBar";
import PlayControl from "./playControl";
import { useDualPane } from "@/hooks/useOrientation";

export default function Bottom() {
    // 双栏时左栏是半屏宽，底部控制区需要更紧凑的高度，
    // 避免在折叠内屏竖持时把封面挤扁。
    const dualPane = useDualPane();
    return (
        <View style={[style.wrapper, dualPane && style.wrapperDualPane]}>
            <SeekBar />
            <PlayControl />
        </View>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        height: rpx(240),
    },
    wrapperDualPane: {
        height: rpx(184),
    },
});
