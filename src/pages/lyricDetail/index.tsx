import React from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";
import Background from "@/pages/musicDetail/components/background";
import Lyric from "@/pages/musicDetail/components/content/lyric";

/**
 * 独立歌词页（极简）
 *
 * 按用户要求：整个页面只有中间的滚动歌词，没有任何返回键、顶栏、
 * 底部控制、封面或其它组件。点击歌词任意位置即返回上一页（播放页）。
 * 横屏/平板/竖屏统一同一套极简舞台；仅歌词行宽在宽屏下适度收拢居中，
 * 避免超宽屏单行过长影响阅读。
 */
export default function LyricDetail() {
    const navigation = useNavigation();
    const goBack = () => navigation.goBack();

    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor="transparent" />
                <View style={styles.stage}>
                    <Lyric
                        hideOperations
                        wideMaxWidth={MAX_CONTENT_WIDTH}
                        onTurnPageClick={goBack}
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
