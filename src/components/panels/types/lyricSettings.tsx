import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import Icon, { IIconName } from "@/components/base/icon";
import PanelBase from "@/components/panels/base/panelBase";
import PanelHeader from "@/components/panels/base/panelHeader";
import { hidePanel, showPanel } from "@/components/panels/usePanel";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useAppConfig } from "@/core/appConfig";
import TrackPlayer from "@/core/trackPlayer";
import desktopLyricBridge from "@/core/desktopLyricBridge";
import rpx from "@/utils/rpx";
import Toast from "@/utils/toast";
import PersistStatus from "@/utils/persistStatus";
import lyricManager from "@/core/lyricManager";
import LyricUtil from "@/native/lyricUtil";
import Text from "@/components/base/appText";

/**
 * 歌词设置面板（新布局 6 宫格）
 *
 * 字体样式 / 歌词进度 / 歌词搜索 → 已有真实面板；
 * 状态栏歌词 → 跳转到基本设置的真实开关（开关/对齐/位置都在那里）；
 * 桌面歌词 / 歌词报错 → 当前版本无对应能力，如实提示，不做假入口。
 */
export default function LyricSettings() {
    const palette = useConceptPalette();
    const currentMusic = TrackPlayer.currentMusic;
    const detailFontSize = PersistStatus.get("lyric.detailFontSize") ?? 1;
    const showStatusBarLyric = useAppConfig("lyric.showStatusBarLyric");

    const cell = (
        key: string,
        icon: IIconName,
        label: string,
        onPress: () => void,
    ) => (
        <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [
                styles.cell,
                { opacity: pressed ? 0.6 : 1 },
            ]}>
            <View
                style={[
                    styles.iconBox,
                    { backgroundColor: palette.accentSoft },
                ]}>
                <Icon name={icon} size={rpx(48)} color={palette.accent} />
            </View>
            <Text style={[styles.cellLabel, { color: palette.text }]}>
                {label}
            </Text>
        </Pressable>
    );

    const items = [
        cell(
            "desktop",
            showStatusBarLyric ? "check-circle" : "album-outline",
            showStatusBarLyric ? "关闭桌面歌词" : "开启桌面歌词",
            async () => {
                if (showStatusBarLyric) {
                    desktopLyricBridge.disable();
                    Toast.success("已关闭桌面歌词");
                } else {
                    const enabled = await desktopLyricBridge.enable();
                    if (enabled) {
                        Toast.success("已开启桌面歌词，回到桌面即可查看");
                    } else {
                        LyricUtil.requestSystemAlertPermission().finally(() => {
                            Toast.warn("请授予悬浮窗权限后再开启桌面歌词");
                        });
                    }
                }
            },
        ),
        cell("style", "cog-8-tooth", "歌词样式", () =>
            showPanel("DesktopLyricStyle"),
        ),
        cell("font", "font-size", "字体样式", () =>
            showPanel("SetFontSize", {
                defaultSelect: detailFontSize ?? 1,
                onSelectChange(value) {
                    PersistStatus.set("lyric.detailFontSize", value);
                },
            }),
        ),
        cell("progress", "arrows-left-right", "歌词进度", () => {
            if (currentMusic) {
                showPanel("SetLyricOffset", {
                    musicItem: currentMusic,
                    onSubmit(offset) {
                        lyricManager.updateLyricOffset(currentMusic, offset);
                        hidePanel();
                    },
                });
            }
        }),
        cell("search", "magnifying-glass", "歌词搜索", () =>
            showPanel("SearchLrc", { musicItem: currentMusic }),
        ),
        cell("error", "exclamation-circle", "歌词报错", () =>
            Toast.warn("歌词由插件源提供，报错请到插件源反馈"),
        ),
    ];

    return (
        <PanelBase
            height={rpx(640)}
            keyboardAvoidBehavior="none"
            renderBody={() => (
                <View style={styles.body}>
                    <PanelHeader title="歌词设置" hideButtons />
                    <View style={styles.grid}>{items}</View>
                </View>
            )}
        />
    );
}

const styles = StyleSheet.create({
    body: {
        width: "100%",
    },
    grid: {
        width: "100%",
        flexDirection: "row",
        flexWrap: "wrap",
        paddingHorizontal: rpx(24),
        paddingTop: rpx(16),
    },
    cell: {
        width: "33.33%",
        alignItems: "center",
        paddingVertical: rpx(24),
    },
    iconBox: {
        width: rpx(108),
        height: rpx(108),
        borderRadius: rpx(28),
        alignItems: "center",
        justifyContent: "center",
    },
    cellLabel: {
        fontSize: rpx(24),
        marginTop: rpx(16),
    },
});
