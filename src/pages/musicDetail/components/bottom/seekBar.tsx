import React, { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import Slider from "@react-native-community/slider";
import timeformat from "@/utils/timeformat";
import { fontSizeConst } from "@/constants/uiConst";
import TrackPlayer, { useProgress } from "@/core/trackPlayer";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";
import Text from "@/components/base/appText";

interface ITimeLabelProps {
    time: number;
    color?: string;
}

function TimeLabel(props: ITimeLabelProps) {
    return (
        <Text style={[style.text, { color: props.color }]}>
            {timeformat(Math.max(props.time, 0))}
        </Text>
    );
}

export default function SeekBar({ compact = false }: { compact?: boolean }) {
    const progress = useProgress(1000);
    const fg = usePlayerForeground();
    const [tmpProgress, setTmpProgress] = useState<number | null>(null);
    const slidingRef = useRef(false);

    return (
        <View style={[style.wrapper, compact && style.wrapperCompact]}>
            <TimeLabel time={tmpProgress ?? progress.position} color={fg.secondary} />
            <Slider
                style={[style.slider, compact && style.sliderCompact]}
                minimumTrackTintColor={fg.accent}
                maximumTrackTintColor={fg.dim}
                thumbTintColor={fg.primary}
                minimumValue={0}
                maximumValue={progress.duration}
                onSlidingStart={() => {
                    slidingRef.current = true;
                }}
                onValueChange={val => {
                    if (slidingRef.current) {
                        setTmpProgress(val);
                    }
                }}
                onSlidingComplete={val => {
                    slidingRef.current = false;
                    setTmpProgress(null);
                    if (val >= progress.duration - 2) {
                        val = progress.duration - 2;
                    }
                    TrackPlayer.seekTo(val);
                }}
                value={progress.position}
            />
            <TimeLabel time={progress.duration} color={fg.secondary} />
        </View>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        height: rpx(40),
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",
    },
    slider: {
        // 用弹性宽度替代固定 73%：单栏时更舒展，
        // 双栏（折叠内屏/分屏）半屏宽下也不会被时间标签顶满
        flex: 1,
        height: rpx(40),
        marginHorizontal: rpx(8),
    },
    text: {
        fontSize: fontSizeConst.description,
        includeFontPadding: false,
    },
    wrapperCompact: {
        height: 28,
    },
    sliderCompact: {
        height: 28,
    },
});
