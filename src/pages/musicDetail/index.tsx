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
import rpx from "@/utils/rpx";

/**
 * 播放页（暖阳主题）
 *
 * 顶部：向左返回箭头 + 居中歌名歌手 + 右上角封面；
 * 中部：旋转的圆形封面 + 右侧竖排按钮（喜欢 / 更多，均为真实功能）；
 * 下部：歌词预览（当前句+下一句，点击进完整歌词页）+ 歌手副标题；
 * 底部：进度条 + 三圆按钮 + 循环/评论/列表。
 * 背景走暖阳渐变 token，与全 App 主题一致。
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
                            <View style={styles.sideWrap}>
                                <CoverSideActions />
                            </View>
                        </View>
                        <SongInfo
                            onPress={() =>
                                !dualPane &&
                                navigate(ROUTE_PATH.LYRIC_DETAIL)
                            }
                        />
                        <View style={styles.spacer} />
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

/** 封面右侧竖排按钮：喜欢 / 更多，均为真实功能（设置入口只在"我的"页） */
function CoverSideActions() {
    const musicItem = useCurrentMusic();
    const isFavorite = useFavorite(musicItem);
    const palette = useConceptPalette();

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
    // 圆圈紧跟顶栏靠上，不再 flex:1 居中，消除上下大片留白
    stage: {
        flexDirection: "row",
        alignItems: "flex-start",
        paddingTop: rpx(8),
        paddingLeft: rpx(16),
        paddingRight: rpx(16),
    },
    // 侧边按钮下移，与圆圈中部大致齐平偏下
    sideWrap: {
        position: "absolute",
        right: rpx(8),
        top: "34%",
    },
    // 撑开圆圈/歌词与底部控制条之间的剩余空间
    spacer: {
        flex: 1,
    },
});
