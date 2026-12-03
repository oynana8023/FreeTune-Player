import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_DUAL_PANE_WIDTH } from "@/constants/uiTokens";
import { useFoldableLayout, useWindowSize } from "@/hooks/useOrientation";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

import Background from "./components/background";
import PlayerHeader from "./components/shell/PlayerHeader";
import PlayerBottom from "./components/shell/PlayerBottom";
import RoundCover from "./components/shell/RoundCover";
import SongInfo from "./components/shell/SongInfo";
import Config from "@/core/appConfig";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { useCurrentMusic } from "@/core/trackPlayer";
import { useConceptPalette } from "@/constants/conceptTokens";
import usePlayerForeground from "./hooks/usePlayerForeground";
import Text from "@/components/base/appText";
import Icon from "@/components/base/icon";
import Lyric from "./components/content/lyric";
import { useNavigation } from "@react-navigation/native";
import rpx from "@/utils/rpx";
import SideActions from "./components/shell/SideActions";
import { showPanel } from "@/components/panels/usePanel";
import MusicSheet, { useFavorite } from "@/core/musicSheet";

/**
 * 播放页（暖阳主题）
 *
 * 竖屏：顶栏 + 大封面 + 歌词预览 + 进度/控制（沉浸单栏，保持不变）。
 *
 * 横屏 / 折叠展开 / 平板（dualPane）——按用户要求重做为「左功能 / 右纯歌词」：
 *   - 左上角：返回键（绝对定位，横跨页面左上角）
 *   - 左右 50/50 平分
 *   - 左栏：上方转动黑胶封面（点击进歌词页）+ 歌名/歌手 + 下方控制区（进度+按钮）
 *   - 右栏：只有滚动歌词（点击歌词进歌词页），不放任何其它控件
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
 * 横屏/平板双栏播放器：左「封面 + 控制」/ 右「纯歌词」。
 *
 * - 返回键绝对定位在整页左上角，不占用左右栏的布局空间。
 * - 左右各 50%，中间一道极细分割线暗示分区。
 * - 右栏歌词隐藏底部操作栏（A/循环/搜索/译/更多），只保留歌词滚动。
 */
function WidePlayerLayout() {
    const navigate = useNavigate();
    const navigation = useNavigation();
    const palette = useConceptPalette();
    const { width, height } = useWindowSize();

    // 【崩溃/溢出修复】横屏旋转瞬间 useWindowDimensions 的 height 可能仍是竖屏大值，
    // 直接用 height 算会把封面撑到超大、挤出右栏（表现为封面溢出+右栏空白）。
    // 只取 min(width,height) 短边（横竖切换都稳定），并给固定 dp 下限与保守系数。
    const shortSide = Math.min(width, height);
    const halfWidth = width * 0.5;
    const discDiameter = Math.max(
        120,
        Math.min(shortSide * 0.46, halfWidth * 0.76),
    );

    return (
        <View style={styles.wideRow}>
            {/* 左上角返回键：绝对定位，不挤占左右栏 */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="返回"
                onPress={() => navigation.goBack()}
                style={({ pressed }) => [
                    styles.wideBackBtn,
                    {
                        backgroundColor: palette.surfaceGlass,
                        opacity: pressed ? 0.6 : 1,
                    },
                ]}>
                <Icon name="arrow-left" size={rpx(40)} color={palette.text} />
            </Pressable>

            {/* 左栏：上封面（点击进歌词页）+ 标题 + 下控制区 */}
            <View style={[styles.wideLeft, { maxWidth: halfWidth }]}>
                {/* 封面容器给明确高度（=直径），杜绝 flex:1 嵌套测量异常导致的溢出 */}
                <View style={[styles.wideCoverStage, { height: discDiameter }]}>
                    <RoundCover
                        diameter={discDiameter}
                        onPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
                    />
                </View>
                <WideSongTitle />
                <View style={styles.wideControlBlock}>
                    <PlayerBottom />
                </View>
            </View>

            {/* 中间分割线 */}
            <View
                style={[
                    styles.wideDivider,
                    { backgroundColor: palette.divider },
                ]}
            />

            {/* 右栏：只有滚动歌词，点击歌词进歌词页 */}
            <View style={[styles.wideRight, { maxWidth: halfWidth }]}>
                <Lyric
                    hideOperations
                    wideMaxWidth={halfWidth * 0.9}
                    onTurnPageClick={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
                />
            </View>
        </View>
    );
}

/** 横屏左栏歌曲标题 */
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

/** 竖屏封面右侧竖排按钮：喜欢 / 更多（横屏不用，控制已并入 PlayerBottom 区） */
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
    // ==== 竖屏单栏 ====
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
    wideBackBtn: {
        position: "absolute",
        top: rpx(16),
        left: rpx(20),
        zIndex: 10,
        width: rpx(76),
        height: rpx(76),
        borderRadius: rpx(38),
        alignItems: "center",
        justifyContent: "center",
    },
    wideLeft: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: rpx(28),
        paddingTop: rpx(48),
    },
    wideCoverStage: {
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
    },
    wideDivider: {
        width: StyleSheet.hairlineWidth,
        marginVertical: rpx(32),
    },
    wideRight: {
        flex: 1,
        width: "100%",
        paddingHorizontal: rpx(12),
    },
    titleGroup: {
        width: "100%",
        alignItems: "center",
        marginTop: rpx(8),
        marginBottom: rpx(4),
    },
    wideTitle: {
        fontSize: rpx(40),
        fontWeight: "800",
        includeFontPadding: false,
    },
    wideArtist: {
        fontSize: rpx(24),
        marginTop: rpx(4),
        includeFontPadding: false,
    },
    wideControlBlock: {
        width: "100%",
    },
});
