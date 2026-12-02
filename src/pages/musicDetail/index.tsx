import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_DUAL_PANE_WIDTH } from "@/constants/uiTokens";
import { useFoldableLayout, useWindowSize } from "@/hooks/useOrientation";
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
import Config from "@/core/appConfig";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useCurrentMusic } from "@/core/trackPlayer";
import { showPanel } from "@/components/panels/usePanel";
import MusicSheet, { useFavorite } from "@/core/musicSheet";
import { useConceptPalette } from "@/constants/conceptTokens";
import usePlayerForeground from "./hooks/usePlayerForeground";
import Text from "@/components/base/appText";
// fg 供 WideSongTitle 使用；WidePlayerLayout 仅需 palette
import rpx from "@/utils/rpx";

/**
 * 播放页（暖阳主题）
 *
 * 竖屏：顶栏 + 大封面 + 歌词预览 + 进度/控制（沉浸单栏）。
 * 横屏 / 折叠展开 / 平板（dualPane）：切换为桌面式双栏——
 *   左栏 = 大黑胶封面（约 45% 宽，垂直居中）；
 *   右栏 = 收起按钮 + 歌名/歌手 + 双行大字歌词 + 进度条 + 控制按钮 + 喜欢/更多。
 * 对齐同类音乐软件横屏播放器（封面在左、信息控制在右）的布局语言。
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
                    {dualPane ? (
                        <WidePlayerLayout />
                    ) : (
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
                                        navigate(ROUTE_PATH.LYRIC_DETAIL)
                                    }
                                />
                            </View>
                            <View style={styles.lyricArea}>
                                <SongInfo
                                    onPress={() =>
                                        navigate(ROUTE_PATH.LYRIC_DETAIL)
                                    }
                                />
                            </View>
                            <View style={styles.sideWrap}>
                                <CoverSideActions />
                            </View>
                            <PlayerBottom />
                        </View>
                    )}
                </View>
            </SafeAreaView>
        </>
    );
}

/**
 * 横屏/平板双栏播放器：左封面 + 右信息/歌词/控制。
 *
 * 与竖屏单栏最大的差别：右栏不再重复塞封面与底部三段，而是把
 * 歌名、双行大字歌词、进度条、控制按钮纵向排列在一列，视觉重心在左侧大封面。
 */
function WidePlayerLayout() {
    const navigate = useNavigate();
    const palette = useConceptPalette();
    const { width, height } = useWindowSize();

    // 左栏约 45%，封面直径按左栏可用宽高取较小值，留出呼吸空间
    const leftPaneWidth = Math.min(width, MAX_DUAL_PANE_WIDTH) * 0.45;
    const discDiameter = Math.max(
        rpx(200),
        Math.min(leftPaneWidth * 0.72, height * 0.8),
    );

    return (
        <View style={styles.wideRow}>
            {/* 左栏：大黑胶封面，垂直居中 */}
            <View
                style={[
                    styles.wideLeft,
                    { maxWidth: MAX_DUAL_PANE_WIDTH * 0.5 },
                ]}>
                <RoundCover
                    diameter={discDiameter}
                    onPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
                />
            </View>

            {/* 右栏：收起 + 歌曲信息 + 歌词预览 + 控制 */}
            <View style={styles.wideRight}>
                <View style={styles.wideHeader}>
                    <PlayerHeader
                        onCoverPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
                    />
                </View>
                <View style={styles.wideSongBlock}>
                    <WideSongTitle />
                </View>
                <View style={styles.wideLyricBlock}>
                    <SongInfo
                        onPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
                    />
                </View>
                <View style={styles.wideControlBlock}>
                    <PlayerBottom />
                </View>
                <View
                    style={[
                        styles.wideSideWrap,
                        { borderTopColor: palette.divider },
                    ]}>
                    <CoverSideActions />
                </View>
            </View>
        </View>
    );
}

/** 横屏右栏歌曲标题：字号比竖屏顶栏更大，作为右栏视觉锚点 */
function WideSongTitle() {
    const musicItem = useCurrentMusic();
    const fg = usePlayerForeground();
    return (
        <View style={styles.titleGroup}>
            <Text
                numberOfLines={1}
                style={[styles.wideTitle, { color: fg.primary }]}>
                {musicItem?.title ?? "--"}
            </Text>
            <Text
                numberOfLines={1}
                style={[styles.wideArtist, { color: fg.secondary }]}>
                {musicItem?.artist ?? ""}
            </Text>
        </View>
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
    // 单栏顶部留白收敛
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
    lyricArea: {
        flex: 1,
        width: "100%",
        justifyContent: "center",
    },
    sideWrap: {
        width: "100%",
        alignItems: "flex-end",
        paddingRight: rpx(52),
        marginTop: rpx(8),
    },
    // ==== 横屏双栏 ====
    wideRow: {
        flex: 1,
        width: "100%",
        flexDirection: "row",
        alignItems: "stretch",
    },
    wideLeft: {
        flex: 4.5,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: rpx(24),
    },
    wideRight: {
        flex: 5.5,
        flexDirection: "column",
        justifyContent: "center",
        paddingHorizontal: rpx(32),
    },
    wideHeader: {
        width: "100%",
    },
    wideSongBlock: {
        width: "100%",
        alignItems: "center",
        marginTop: rpx(4),
    },
    titleGroup: {
        width: "100%",
        alignItems: "center",
    },
    wideTitle: {
        fontSize: rpx(48),
        fontWeight: "800",
        includeFontPadding: false,
    },
    wideArtist: {
        fontSize: rpx(26),
        marginTop: rpx(8),
        includeFontPadding: false,
    },
    wideLyricBlock: {
        flex: 1,
        width: "100%",
        justifyContent: "center",
        minHeight: rpx(160),
    },
    wideControlBlock: {
        width: "100%",
    },
    wideSideWrap: {
        width: "100%",
        alignItems: "center",
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: rpx(8),
        marginTop: rpx(4),
    },
});
