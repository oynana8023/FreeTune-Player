import React from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";

import Background from "@/pages/musicDetail/components/background";
import PlayerHeader from "@/pages/musicDetail/components/shell/PlayerHeader";
import PlayerBottom from "@/pages/musicDetail/components/shell/PlayerBottom";
import Lyric from "@/pages/musicDetail/components/content/lyric";

/**
 * 独立歌词页（暖阳主题）
 *
 * 与播放页共用顶部栏 / 底部控制条；中间是逐行高亮的歌词。
 * 右侧不再放任何图标按钮——歌词设置等入口收敛到"更多"面板，
 * 避免与暖阳简洁风格冲突。点歌词区返回播放页。
 */
export default function LyricDetail() {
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

const styles = StyleSheet.create({
    stage: {
        flex: 1,
        width: "100%",
    },
});
