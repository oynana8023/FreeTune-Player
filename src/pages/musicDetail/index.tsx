import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { useFoldableLayout } from "@/hooks/useOrientation";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Background from "./components/background";
import Bottom from "./components/bottom";
import Content from "./components/content";
import Lyric from "./components/content/lyric";
import NavBar from "./components/navBar";
import Config from "@/core/appConfig";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";

export default function MusicDetail() {
    /*
     * 折叠形态布局：
     *   dualPane → 双栏（左封面+控制 / 右歌词）
     *   tabletop → 半折姿态，可用高度被压缩，退回单栏
     *   compact  → 单栏
     * 未集成铰链原生模块时，useFoldableLayout 自动退化为纯尺寸类判断。
     */
    const dualPane = useFoldableLayout() === "dualPane";

    useEffect(() => {
        const needAwake = Config.getConfig("basic.musicDetailAwake");
        if (needAwake) {
            activateKeepAwakeAsync();
        }
        return () => {
            if (needAwake) {
                deactivateKeepAwake();
            }
        };
    }, []);

    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor={"transparent"} />
                {/*
                 * 双栏布局：左栏 = 封面/操作区 + 播放控制，右栏 = 歌词。
                 * 以 useDualPane 驱动（横屏 或 宽屏断点），覆盖折叠内屏展开、
                 * 平板、分屏与阔直板；超宽屏时整体限制最大宽度并居中，避免内容被拉散。
                 */}
                <View
                    style={[
                        style.bodyWrapper,
                        dualPane && style.bodyWrapperWide,
                    ]}>
                    <View style={globalStyle.flex1}>
                        <NavBar />
                        <Content />
                        <Bottom />
                    </View>
                    {dualPane ? (
                        <View style={globalStyle.flex1}>
                            <Lyric />
                        </View>
                    ) : null}
                </View>
            </SafeAreaView>
        </>
    );
}

const style = StyleSheet.create({
    bodyWrapper: {
        width: "100%",
        flex: 1,
        flexDirection: "row",
    },
    bodyWrapperWide: {
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: "center",
    },
});
