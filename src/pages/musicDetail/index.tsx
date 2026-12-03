import StatusBar from "@/components/base/statusBar";
import globalStyle from "@/constants/globalStyle";
import { MAX_DUAL_PANE_WIDTH } from "@/constants/uiTokens";
import { useFoldableLayout, useWindowSize } from "@/hooks/useOrientation";
import React, { useEffect, useState } from "react";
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
                        <PortraitPlayerLayout />
                    )}
                </View>
            </SafeAreaView>
        </>
    );
}

/**
 * 竖屏单栏播放器：独立组件，不复用任何横屏样式。
 *
 * 布局顺序与竖屏原始设计一致：顶栏 → 封面 → 歌词预览 → 侧按钮 → 控制区。
 * 【重叠修复】旧版 stage 里 RoundCover 的 container 是 flex:1（无固定高度），
 * 矮屏下 flex 收缩会把 lyricArea 压没，SongInfo 的 5 行歌词溢出压到封面上。
 * 现在用实测尺寸给封面一个确定高度，歌词区拿剩余空间且 minHeight 兜底，
 * 各块互不侵占。
 */
function PortraitPlayerLayout() {
    const navigate = useNavigate();
    const { width, height } = useWindowSize();

    // 封面直径：竖屏按屏宽取 0.58，但不超过可用高度的 40%，避免挤占歌词区
    const discSize = Math.max(150, Math.min(width * 0.58, height * 0.4));

    return (
        <View style={globalStyle.flex1}>
            <PlayerHeader
                onCoverPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
            />
            {/* 封面：明确高度 = 直径，杜绝 flex 测量异常 */}
            <View style={[styles.stage, { height: discSize }]}>
                <RoundCover
                    diameter={discSize}
                    onPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
                />
            </View>
            {/* 歌词预览：拿剩余空间，minHeight 保证 5 行歌词不被压没 */}
            <View style={styles.lyricArea}>
                <SongInfo onPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)} />
            </View>
            <View style={styles.sideWrap}>
                <CoverSideActions />
            </View>
            <PlayerBottom />
        </View>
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

    /*
     * 【布局根因修复】旧版用 maxWidth: halfWidth + width:"100%" 约束两栏，
     * 再用 shortSide*0.46 算封面固定直径。旋转瞬间 useWindowDimensions 可能
     * 仍是上一帧的竖屏值，halfWidth 变小会把两栏同时压窄；同时封面直径
     * + 控制区固定高度会超过实际可用高度，flex 居中溢出后内容被挤到左侧，
     * 表现为「封面溢出 + 控件堆在左边 + 右栏空白」。
     *
     * 现在以 onLayout 实测尺寸为唯一布局依据（useWindowDimensions 只做初值
     * 和变化兜底），两栏只用 flex:1 + minWidth:0 平分，不再设 maxWidth；
     * 封面直径由左栏实测宽高倒推，并在高度上预留标题/控制区，保证不溢出。
     */
    const [stage, setStage] = useState({ width, height });
    const [left, setLeft] = useState({ width: width / 2, height });

    useEffect(() => {
        setStage(prev =>
            prev.width === width && prev.height === height
                ? prev
                : { width, height },
        );
    }, [width, height]);

    // 固定 dp 预留：标题约 60 + 紧凑控制区约 136（进度 28 + 按钮 76 + 底栏 32）
    // 再留约 29dp 呼吸位，保证封面+标题+控制在横屏短边（约 540dp）下完整居中不贴底
    const reservedHeight = 225;
    const leftPadding = 12;
    const coverSpace = Math.max(96, left.height - reservedHeight);
    const coverWidth = Math.max(96, left.width - leftPadding * 2);
    const discDiameter = Math.max(
        96,
        Math.min(coverWidth * 0.86, coverSpace, 340),
    );

    return (
        <View
            style={styles.wideRow}
            onLayout={e => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (w > 0 && h > 0) {
                    setStage(prev =>
                        prev.width === w && prev.height === h
                            ? prev
                            : { width: w, height: h },
                    );
                }
            }}>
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
            <View
                style={styles.wideLeft}
                onLayout={e => {
                    const { width: w, height: h } = e.nativeEvent.layout;
                    if (w > 0 && h > 0) {
                        setLeft(prev =>
                            prev.width === w && prev.height === h
                                ? prev
                                : { width: w, height: h },
                        );
                    }
                }}>
                {/* 封面容器高度 = 直径，杜绝 flex:1 嵌套测量异常导致的溢出 */}
                <View style={[styles.wideCoverStage, { height: discDiameter }]}>
                    <RoundCover
                        diameter={discDiameter}
                        onPress={() => navigate(ROUTE_PATH.LYRIC_DETAIL)}
                    />
                </View>
                <WideSongTitle />
                <View style={styles.wideControlBlock}>
                    <PlayerBottom compact />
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
            <View style={styles.wideRight}>
                <Lyric
                    hideOperations
                    blankRatio={0.3}
                    wideMaxWidth={Math.min(stage.width * 0.44, 560)}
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
            horizontal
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
    // ==== 竖屏单栏（独立，与横屏样式不共用） ====
    stage: {
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        paddingHorizontal: rpx(16),
    },
    lyricArea: {
        flex: 1,
        minHeight: rpx(240),
        width: "100%",
        justifyContent: "center",
        // 封面与歌词之间留出呼吸感，不再紧贴
        marginTop: rpx(24),
    },
    sideWrap: {
        width: "100%",
        alignItems: "flex-end",
        paddingRight: rpx(52),
        marginTop: rpx(8),
        flexShrink: 0,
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
        // 关键：禁止内容固有宽度把这一栏撑开，保证两栏严格 50/50
        minWidth: 0,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 12,
        paddingTop: 8,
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
        // 与左栏对称：去掉 width:"100%" 与 flex 的冲突，靠 minWidth 守边界
        minWidth: 0,
        paddingHorizontal: 8,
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
