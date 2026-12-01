import React from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { useCurrentMusic } from "@/core/trackPlayer";
import rpx from "@/utils/rpx";

import Background from "@/pages/musicDetail/components/background";
import PlayerHeader from "@/pages/musicDetail/components/shell/PlayerHeader";
import PlayerBottom from "@/pages/musicDetail/components/shell/PlayerBottom";
import Lyric from "@/pages/musicDetail/components/content/lyric";
import SideActions from "@/pages/musicDetail/components/shell/SideActions";
import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer from "@/core/trackPlayer";
import { useI18N } from "@/core/i18n";

/**
 * 独立歌词页（新布局 · 暖阳主题）
 *
 * 与播放页共用顶部栏 / 底部控制条；中间是逐行高亮的歌词，
 * 右侧竖排按钮：歌词设置 / 返回封面。点歌词区返回播放页。
 */
export default function LyricDetail() {
    const navigation = useNavigation();
    const musicItem = useCurrentMusic();
    const { t } = useI18N();

    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor="transparent" />
                <PlayerHeader onCoverPress={() => navigation.goBack()} />
                <View style={styles.stage}>
                    <View style={styles.lyricArea}>
                        <Lyric onTurnPageClick={() => navigation.goBack()} />
                    </View>
                    <SideActions
                        actions={[
                            {
                                key: "settings",
                                icon: "cog-8-tooth",
                                label: "歌词设置",
                                onPress: () => showPanel("LyricSettings"),
                            },
                            {
                                key: "lyric",
                                icon: "lyric",
                                label: "封面",
                                onPress: () => navigation.goBack(),
                            },
                        ]}
                    />
                </View>
                <PlayerBottom />
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    stage: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        paddingRight: rpx(24),
    },
    lyricArea: {
        flex: 1,
    },
});
