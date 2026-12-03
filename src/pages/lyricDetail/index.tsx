import React from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";
import { useFoldableLayout } from "@/hooks/useOrientation";
import Background from "@/pages/musicDetail/components/background";
import PlayerHeader from "@/pages/musicDetail/components/shell/PlayerHeader";
import PlayerBottom from "@/pages/musicDetail/components/shell/PlayerBottom";
import Lyric from "@/pages/musicDetail/components/content/lyric";

/**
 * 独立歌词页 —— 竖屏 / 横屏两套完全独立的 UI，互不复用布局。
 *
 * 竖屏（compact）：恢复原始完整设计——顶栏（返回 + 歌名 + 右上封面）+
 *   逐行高亮歌词 + 底部控制条，与横屏极简版无关。
 *
 * 横屏 / 平板（dualPane）：极简舞台——只有中间滚动歌词，无顶栏 / 底栏 /
 *   操作栏 / 封面，点击歌词返回播放页。仅歌词行宽适度收拢居中。
 *
 * 两者只共用「功能逻辑」：同一套歌词状态、播放控制与返回行为。
 */
export default function LyricDetail() {
    const fold = useFoldableLayout();
    return fold === "compact" ? <PortraitLyricPage /> : <WideLyricPage />;
}

/** 竖屏歌词页：顶栏 + 歌词 + 底栏（原始设计） */
function PortraitLyricPage() {
    const navigation = useNavigation();
    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor="transparent" />
                <PlayerHeader onCoverPress={() => navigation.goBack()} />
                <View style={styles.stage}>
                    <Lyric onTurnPageClick={() => navigation.goBack()} />
                </View>
                <PlayerBottom />
            </SafeAreaView>
        </>
    );
}

/** 横屏歌词页：极简纯歌词舞台 */
function WideLyricPage() {
    const navigation = useNavigation();
    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor="transparent" />
                <View style={styles.stage}>
                    <Lyric
                        hideOperations
                        blankRatio={0.3}
                        wideMaxWidth={MAX_CONTENT_WIDTH}
                        onTurnPageClick={() => navigation.goBack()}
                    />
                </View>
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    stage: {
        flex: 1,
        width: "100%",
    },
});
