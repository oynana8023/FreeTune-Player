import React from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import StatusBar from "@/components/base/statusBar";
import Text from "@/components/base/appText";
import globalStyle from "@/constants/globalStyle";
import { MAX_DUAL_PANE_WIDTH } from "@/constants/uiTokens";
import {
    useFoldableLayout,
    useWindowSize,
} from "@/hooks/useOrientation";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";

import Background from "@/pages/musicDetail/components/background";
import PlayerHeader from "@/pages/musicDetail/components/shell/PlayerHeader";
import PlayerBottom from "@/pages/musicDetail/components/shell/PlayerBottom";
import RoundCover from "@/pages/musicDetail/components/shell/RoundCover";
import SongInfo from "@/pages/musicDetail/components/shell/SongInfo";
import Lyric from "@/pages/musicDetail/components/content/lyric";
import { useCurrentMusic } from "@/core/trackPlayer";
import rpx from "@/utils/rpx";

/**
 * 独立歌词页（暖阳主题）
 *
 * 竖屏：顶部栏 + 全屏歌词舞台 + 底部控制条（纯歌词沉浸）。
 * 横屏 / 折叠展开 / 平板（dualPane）：桌面式双栏——
 *   左栏 = 大黑胶封面 + 歌曲信息（垂直居中，约 45% 宽）；
 *   右栏 = 完整歌词舞台（占满右栏）。
 * 与播放页横屏共用同一套双栏视觉语言，避免"竖屏布局硬拉成横条"。
 */
export default function LyricDetail() {
    const navigation = useNavigation();
    const dualPane = useFoldableLayout() === "dualPane";
    const goBack = () => navigation.goBack();

    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor="transparent" />
                <View
                    style={[
                        styles.bodyWrapper,
                        dualPane && styles.bodyWrapperWide,
                    ]}>
                    {dualPane ? (
                        <WideLyricLayout onBack={goBack} />
                    ) : (
                        <View style={globalStyle.flex1}>
                            <PlayerHeader onCoverPress={goBack} />
                            <View style={styles.stage}>
                                <Lyric onTurnPageClick={goBack} />
                            </View>
                            <PlayerBottom />
                        </View>
                    )}
                </View>
            </SafeAreaView>
        </>
    );
}

/** 横屏双栏歌词页：左封面+信息，右歌词舞台 */
function WideLyricLayout({ onBack }: { onBack: () => void }) {
    const { width, height } = useWindowSize();
    const fg = usePlayerForeground();
    const musicItem = useCurrentMusic();

    const leftPaneWidth = Math.min(width, MAX_DUAL_PANE_WIDTH) * 0.45;
    const discDiameter = Math.max(
        rpx(180),
        Math.min(leftPaneWidth * 0.62, height * 0.62),
    );

    return (
        <View style={styles.wideRow}>
            <View
                style={[
                    styles.wideLeft,
                    { maxWidth: MAX_DUAL_PANE_WIDTH * 0.5 },
                ]}>
                <View style={styles.wideHeader}>
                    <PlayerHeader onCoverPress={onBack} />
                </View>
                <View style={styles.coverStage}>
                    <RoundCover diameter={discDiameter} onPress={onBack} />
                </View>
                <View style={styles.infoArea}>
                    <Text
                        numberOfLines={1}
                        style={[styles.wideTitle, { color: fg.primary }]}>
                        {musicItem?.title ?? "--"}
                    </Text>
                    <SongInfo onPress={onBack} />
                </View>
                <PlayerBottom />
            </View>
            <View style={styles.wideRight}>
                <Lyric onTurnPageClick={onBack} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    bodyWrapper: {
        width: "100%",
        flex: 1,
        flexDirection: "row",
    },
    bodyWrapperWide: {
        maxWidth: MAX_DUAL_PANE_WIDTH,
        alignSelf: "center",
    },
    stage: {
        flex: 1,
        width: "100%",
    },
    // ==== 横屏双栏 ====
    wideRow: {
        flex: 1,
        width: "100%",
        flexDirection: "row",
    },
    wideLeft: {
        flex: 4.5,
        flexDirection: "column",
        justifyContent: "center",
        paddingHorizontal: rpx(24),
    },
    wideRight: {
        flex: 5.5,
        justifyContent: "center",
        paddingHorizontal: rpx(24),
    },
    wideHeader: {
        width: "100%",
    },
    coverStage: {
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        flex: 1,
    },
    infoArea: {
        width: "100%",
        alignItems: "center",
    },
    wideTitle: {
        fontSize: rpx(44),
        fontWeight: "800",
        includeFontPadding: false,
        marginBottom: rpx(4),
    },
});
