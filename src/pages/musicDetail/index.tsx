import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";
import { useFoldableLayout } from "@/hooks/useOrientation";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

import Background from "./components/background";
import PlayerHeader from "./components/shell/PlayerHeader";
import PlayerBottom from "./components/shell/PlayerBottom";
import RoundCover from "./components/shell/RoundCover";
import SongInfo from "./components/shell/SongInfo";
import SideActions from "./components/shell/SideActions";
import Lyric from "./components/content/lyric";
import Config from "@/core/appConfig";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useCurrentMusic } from "@/core/trackPlayer";
import { showPanel } from "@/components/panels/usePanel";
import MusicSheet, { useFavorite } from "@/core/musicSheet";
import { useConceptPalette } from "@/constants/conceptTokens";

/**
 * 播放页（暖阳主题）
 *
 * 顶部：圆形收起 + 居中歌名歌手 + 右上角封面；
 * 中部：会旋转的黑胶唱片 + 右侧竖排按钮（喜欢 / 设置 / 更多，均为真实功能）；
 * 下部：歌名 + 副标题；
 * 底部：进度条 + 三圆按钮 + 循环/评论/列表。
 * 折叠双栏时右栏直接展示歌词，无需跳页。
 */
export default function MusicDetail() {
    const dualPane = useFoldableLayout() === "dualPane";
    const navigate = useNavigate();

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
                <StatusBar backgroundColor="transparent" />
                <View
                    style={[
                        style.bodyWrapper,
                        dualPane && style.bodyWrapperWide,
                    ]}>
                    <View style={globalStyle.flex1}>
                        <PlayerHeader
                            onCoverPress={() =>
                                navigate(ROUTE_PATH.LYRIC_DETAIL)
                            }
                        />
                        <View style={styles.stage}>
                            <RoundCover
                                onPress={() =>
                                    !dualPane &&
                                    navigate(ROUTE_PATH.LYRIC_DETAIL)
                                }
                            />
                            <CoverSideActions />
                        </View>
                        <SongInfo />
                        <PlayerBottom />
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

/** 唱片右侧竖排按钮：喜欢 / 设置（设置页里含音质等）/ 更多，均为真实功能 */
function CoverSideActions() {
    const musicItem = useCurrentMusic();
    const isFavorite = useFavorite(musicItem);
    const palette = useConceptPalette();
    const navigate = useNavigate();

    return (
        <SideActions
            actions={[
                {
                    key: "favorite",
                    icon: isFavorite ? "heart" : "heart-outline",
                    label: isFavorite ? "取消喜欢" : "喜欢",
                    color: isFavorite ? palette.accent : undefined,
                    onPress: () => {
                        if (!musicItem) {
                            return;
                        }
                        if (isFavorite) {
                            MusicSheet.removeMusic(
                                MusicSheet.defaultSheet.id,
                                musicItem,
                            );
                        } else {
                            MusicSheet.addMusic(
                                MusicSheet.defaultSheet.id,
                                musicItem,
                            );
                        }
                    },
                },
                {
                    key: "setting",
                    icon: "cog-8-tooth",
                    label: "设置",
                    onPress: () =>
                        navigate(ROUTE_PATH.SETTING, { type: "basic" }),
                },
                {
                    key: "more",
                    icon: "ellipsis-vertical",
                    label: "更多",
                    onPress: () => {
                        if (musicItem) {
                            showPanel("MusicItemOptions", {
                                musicItem,
                                from: ROUTE_PATH.MUSIC_DETAIL,
                            });
                        }
                    },
                },
            ]}
        />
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

const styles = StyleSheet.create({
    stage: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 8,
        paddingRight: 8,
    },
});
