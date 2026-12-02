import React from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_DUAL_PANE_WIDTH } from "@/constants/uiTokens";
import { useFoldableLayout } from "@/hooks/useOrientation";

import Background from "@/pages/musicDetail/components/background";
import PlayerHeader from "@/pages/musicDetail/components/shell/PlayerHeader";
import PlayerBottom from "@/pages/musicDetail/components/shell/PlayerBottom";
import RoundCover from "@/pages/musicDetail/components/shell/RoundCover";
import SongInfo from "@/pages/musicDetail/components/shell/SongInfo";
import Lyric from "@/pages/musicDetail/components/content/lyric";

/**
 * 独立歌词页（暖阳主题）
 *
 * 竖屏：顶部栏 + 全屏歌词舞台 + 底部控制条（纯歌词沉浸）。
 * 横屏 / 折叠展开 / 平板（dualPane）：切换为桌面/平板式双栏——
 *   左栏 = 旋转封面 + 当前歌曲信息 + 播放控制；
 *   右栏 = 完整歌词舞台。
 * 与播放页横屏共用同一套双栏视觉语言，避免“竖屏布局硬拉成横条”。
 * 右侧不再放任何图标按钮——歌词设置等入口收敛到“更多”面板。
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
                    <View style={globalStyle.flex1}>
                        <PlayerHeader onCoverPress={goBack} />
                        {dualPane ? (
                            /* 双栏左半：封面 + 歌曲信息，垂直居中，占据剩余空间 */
                            <View style={styles.dualLeft}>
                                <View style={styles.coverStage}>
                                    <RoundCover />
                                </View>
                                <View style={styles.infoArea}>
                                    <SongInfo onPress={goBack} />
                                </View>
                            </View>
                        ) : (
                            /* 单栏：全屏歌词舞台 */
                            <View style={styles.stage}>
                                <Lyric onTurnPageClick={goBack} />
                            </View>
                        )}
                        <PlayerBottom />
                    </View>
                    {dualPane ? (
                        /* 双栏右半：完整歌词舞台 */
                        <View style={globalStyle.flex1}>
                            <Lyric onTurnPageClick={goBack} />
                        </View>
                    ) : null}
                </View>
            </SafeAreaView>
        </>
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
    dualLeft: {
        flex: 1,
        width: "100%",
        justifyContent: "center",
    },
    coverStage: {
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
    },
    infoArea: {
        width: "100%",
    },
    stage: {
        flex: 1,
        width: "100%",
    },
});
