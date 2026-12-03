import React, { memo, useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@react-navigation/native";
import rpx from "@/utils/rpx";
import { tintAlpha, glassAlpha } from "@/constants/uiTokens";
import { useConceptPalette } from "@/constants/conceptTokens";
import { CircularProgressBase } from "react-native-circular-progress-indicator";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { showPanel } from "../panels/usePanel";
import useColors from "@/hooks/useColors";
import TrackPlayer, { useCurrentMusic, useMusicState, useProgress } from "@/core/trackPlayer";
import { musicIsBuffering, musicIsPaused } from "@/utils/trackUtils";
import MusicInfo from "./musicInfo";
import Icon from "@/components/base/icon.tsx";
import { useInDesktopShell } from "@/components/desktopShell";

function CircularPlayBtn() {
    // 底部圆形进度条 1s 刷新即可，减少常驻组件的渲染频率
    const progress = useProgress(1000);
    const musicState = useMusicState();
    const colors = useColors();

    // 乐观态：点击后立即切换图标给出反馈，null 表示跟随底层播放状态
    const [optimisticPaused, setOptimisticPaused] = useState<boolean | null>(
        null,
    );
    // 底层状态真正变化后，交还控制权给底层
    useEffect(() => {
        setOptimisticPaused(null);
    }, [musicState]);

    const isPaused = optimisticPaused ?? musicIsPaused(musicState);
    // 取源/缓冲阶段：显示转圈，避免点歌后图标已变“暂停”却迟迟没声音
    const buffering =
        optimisticPaused === null && musicIsBuffering(musicState);

    const togglePlay = async () => {
        // 缓冲中按一下先取消，避免“loading 时再点开始”变成重复 play
        if (buffering) {
            try {
                await TrackPlayer.pause();
            } catch {}
            return;
        }
        const nextPaused = !isPaused;
        setOptimisticPaused(nextPaused);
        try {
            if (nextPaused) {
                await TrackPlayer.pause();
            } else {
                await TrackPlayer.play();
            }
        } catch {
            // 操作失败：回滚到实际状态，避免图标与播放状态不一致
            setOptimisticPaused(null);
        }
    };

    return (
        <CircularProgressBase
            activeStrokeWidth={rpx(4)}
            inActiveStrokeWidth={rpx(2)}
            inActiveStrokeOpacity={0.2}
            value={
                progress?.duration
                    ? (100 * progress.position) / progress.duration
                    : 0
            }
            duration={100}
            radius={rpx(36)}
            activeStrokeColor={colors.musicBarText}
            inActiveStrokeColor={colors.textSecondary}>
            {/*
                播放键必须几何居中于圆环。旧版直接用 IconButton，其 Pressable 带
                alignSelf:flex-start，覆盖了 CircularProgressBase valueContainer 的
                alignItems:center，导致三角偏右下。这里用一个铺满且双向居中的容器
                包裹图标，彻底消除偏移；三角图标自身视觉重心略偏左，补一点右移让它
                看起来正好在圆心。
            */}
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={buffering ? "正在加载歌曲" : "播放或暂停歌曲"}
                hitSlop={{ top: 10, left: 10, right: 10, bottom: 10 }}
                onPress={togglePlay}
                style={({ pressed }) => [
                    playStyle.center,
                    { opacity: pressed ? 0.7 : 1 },
                ]}>
                <View style={playStyle.iconShift}>
                    {buffering ? (
                        <ActivityIndicator
                            size="small"
                            color={colors.musicBarText}
                        />
                    ) : (
                        <Icon
                            name={isPaused ? "play" : "pause"}
                            size={rpx(42)}
                            color={colors.musicBarText}
                        />
                    )}
                </View>
            </Pressable>
        </CircularProgressBase>
    );
}
function MusicBar() {
    const musicItem = useCurrentMusic();

    const [showKeyboard, setKeyboardStatus] = useState(false);

    const colors = useColors();
    const palette = useConceptPalette();
    const { dark } = useTheme();
    const safeAreaInsets = useSafeAreaInsets();
    // 桌面/横屏/平板模式下，左侧侧栏已有「当前播放卡片」，
    // 所有二级页面的底部播放条一律不显示，避免重复与占位置。
    // 一处判断覆盖全部 13 个引用页；竖屏（非桌面外壳）不受影响。
    const inDesktopShell = useInDesktopShell();

    // 概念版玻璃拟态音乐栏：深色用白透、浅色用黑透，透出后方内容
    const glassBg = dark
        ? tintAlpha("#1E1E1E", glassAlpha.strong)
        : tintAlpha("#FFFFFF", glassAlpha.strong);

    useEffect(() => {
        const showSubscription = Keyboard.addListener("keyboardDidShow", () => {
            setKeyboardStatus(true);
        });
        const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
            setKeyboardStatus(false);
        });

        return () => {
            showSubscription.remove();
            hideSubscription.remove();
        };
    }, []);

    // 桌面外壳模式：底部播放条完全隐藏（左侧侧栏已有当前播放卡片）
    if (inDesktopShell) {
        return null;
    }

    return (
        <>
            {musicItem && !showKeyboard && (
                <View
                    style={[
                        style.outer,
                        {
                            paddingLeft: rpx(20),
                            paddingRight: safeAreaInsets.right + rpx(20),
                        },
                    ]}>
                    <View
                        style={[
                            style.wrapper,
                            {
                                backgroundColor: glassBg,
                                borderColor: palette.divider,
                                shadowColor: palette.shadow,
                            },
                        ]}>
                        <MusicInfo musicItem={musicItem} />
                        <View style={style.actionGroup}>
                            <CircularPlayBtn />
                            {/* 用 Pressable 包一层：Icon 直接透传 onPress 时没有
                                accessibilityRole，读屏无法识别成按钮 */}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="播放列表"
                                hitSlop={8}
                                onPress={() => {
                                    showPanel("PlayList");
                                }}
                                style={({ pressed }) => [
                                    style.actionIcon,
                                    { opacity: pressed ? 0.6 : 1 },
                                ]}>
                                <Icon
                                    name="playlist"
                                    size={rpx(56)}
                                    color={colors.musicBarText}
                                />
                            </Pressable>
                        </View>
                    </View>
                </View>
            )}
        </>
    );
}

export default memo(MusicBar);

const style = StyleSheet.create({
    /** 外层留白：让播放条成为悬浮胶囊，而不是贴着屏幕底的色块 */
    outer: {
        width: "100%",
        paddingTop: rpx(6),
        paddingBottom: rpx(10),
    },
    wrapper: {
        width: "100%",
        maxWidth: rpx(1160),
        alignSelf: "center",
        height: rpx(124),
        flexDirection: "row",
        alignItems: "center",
        paddingRight: rpx(24),
        borderRadius: rpx(34),
        borderWidth: StyleSheet.hairlineWidth,
        overflow: "hidden",
        shadowOffset: { width: 0, height: rpx(8) },
        shadowOpacity: 0.16,
        shadowRadius: rpx(22),
        elevation: 10,
    },
    actionGroup: {
        width: rpx(200),
        justifyContent: "flex-end",
        flexDirection: "row",
        alignItems: "center",
    },
    actionIcon: {
        marginLeft: rpx(36),
    },
});

/** 圆形播放键：铺满圆环 inner 区域并双向居中，杜绝三角偏移 */
const playStyle = StyleSheet.create({
    center: {
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
    },
    // play 三角在 24x24 viewBox 中的几何中心略偏左，右移一点让视觉重心落在圆心
    iconShift: {
        transform: [{ translateX: rpx(2) }],
    },
});
