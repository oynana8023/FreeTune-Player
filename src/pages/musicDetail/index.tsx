import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_DUAL_PANE_WIDTH } from "@/constants/uiTokens";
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
 * 中上部：旋转的圆形封面（顶部留白收敛，整体上移，不再空一大块）；
 * 中部：歌词预览（当前句前后共 5 行、行距舒展，点击进完整歌词页）+ 歌手副标题；
 * 中下部：右侧竖排按钮（喜欢 / 更多，均下移到歌词下方靠右，方便单手点击）；
 * 底部：进度条 + 三圆按钮 + 循环/评论/列表（下方仅留少量空白）。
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
                        <View style={styles.topSpacer} />
                        <View style={styles.stage}>
                            <RoundCover
                                onPress={() =>
                                    !dualPane &&
                                    navigate(ROUTE_PATH.LYRIC_DETAIL)
                                }
                            />
                        </View>
                        <View style={styles.lyricArea}>
                            <SongInfo
                                onPress={() =>
                                    !dualPane &&
                                    navigate(ROUTE_PATH.LYRIC_DETAIL)
                                }
                            />
                        </View>
                        <View style={styles.sideWrap}>
                            <CoverSideActions />
                        </View>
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
        maxWidth: MAX_DUAL_PANE_WIDTH,
        alignSelf: "center",
    },
});

const styles = StyleSheet.create({
    // 顶部留白收敛（原来 flex:1 把圆圈推得太低、歌词上方过空）
    topSpacer: {
        flex: 0.5,
        minHeight: rpx(16),
    },
    stage: {
        flexDirection: "row",
        alignItems: "flex-start",
        width: "100%",
        paddingTop: rpx(4),
        paddingHorizontal: rpx(16),
    },
    // 歌词区占据剩余垂直空间并垂直居中，行与行之间不再挤在一起
    lyricArea: {
        flex: 1,
        width: "100%",
        justifyContent: "center",
    },
    // 侧边按钮在歌词下方、靠右，方便单手点击
    sideWrap: {
        width: "100%",
        alignItems: "flex-end",
        paddingRight: rpx(52),
        marginTop: rpx(8),
    },
});
