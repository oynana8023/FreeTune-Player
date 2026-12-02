import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import Color from "color";

import ListItem from "@/components/base/listItem";
import ThemeText from "@/components/base/themeText";
import ThemeSwitch from "@/components/base/switch";
import PanelBase from "@/components/panels/base/panelBase";
import PanelHeader from "@/components/panels/base/panelHeader";
import { hidePanel, showPanel } from "@/components/panels/usePanel";
import { useConceptPalette } from "@/constants/conceptTokens";
import Config from "@/core/appConfig";
import { useI18N } from "@/core/i18n";
import LyricUtil, { DESKTOP_LYRIC_DEFAULTS } from "@/native/lyricUtil";
import useColors from "@/hooks/useColors";
import rpx from "@/utils/rpx";
import Slider from "@react-native-community/slider";

/**
 * 桌面歌词样式面板
 *
 * 由桌面歌词卡片上的「设置」按钮唤起，实时调整歌词颜色 / 字号 / 卡片透明度。
 * 每次调整同时写入配置（持久化）并调用原生 setDesktopStyle 立即生效。
 */
export default function DesktopLyricStyle() {
    const { t } = useI18N();
    const palette = useConceptPalette();
    const colors = useColors();

    const [color, setColor] = useState(
        Config.getConfig("lyric.desktopColor") ?? DESKTOP_LYRIC_DEFAULTS.color,
    );
    const [translationColor, setTranslationColor] = useState(
        Config.getConfig("lyric.desktopTranslationColor") ?? DESKTOP_LYRIC_DEFAULTS.translationColor,
    );
    const [fontSize, setFontSize] = useState(
        Config.getConfig("lyric.desktopFontSize") ?? DESKTOP_LYRIC_DEFAULTS.fontSize,
    );
    const [opacity, setOpacity] = useState(
        Config.getConfig("lyric.desktopOpacity") ?? DESKTOP_LYRIC_DEFAULTS.opacity,
    );
    const [width, setWidth] = useState(
        Config.getConfig("lyric.desktopWidth") ?? DESKTOP_LYRIC_DEFAULTS.widthPercent,
    );
    const [dualLine, setDualLine] = useState(
        !!Config.getConfig("lyric.desktopDualLine"),
    );

    const pushStyle = (next: {
        color?: string;
        translationColor?: string;
        fontSize?: number;
        opacity?: number;
    }) => {
        const c = next.color ?? color;
        const tc = next.translationColor ?? translationColor;
        const f = next.fontSize ?? fontSize;
        const o = next.opacity ?? opacity;
        LyricUtil.setDesktopStyle({
            color: c,
            translationColor: tc,
            fontSize: f,
            opacity: o,
        });
    };

    return (
        <PanelBase
            height={rpx(760)}
            keyboardAvoidBehavior="none"
            renderBody={() => (
                <View style={styles.body}>
                    <PanelHeader title={t("panel.desktopLyricStyle.title")} />
                    <View style={styles.content}>
                        {/* 歌词颜色 */}
                        <ListItem
                            withHorizontalPadding
                            onPress={() => {
                                hidePanel();
                                showPanel("ColorPicker", {
                                    defaultColor: color,
                                    closePanelWhenSelected: false,
                                    onSelected: (selected: Color) => {
                                        const hex = selected.hex().toString();
                                        setColor(hex);
                                        Config.setConfig("lyric.desktopColor", hex);
                                        pushStyle({ color: hex });
                                        showPanel("DesktopLyricStyle");
                                    },
                                });
                            }}>
                            <ListItem.Content
                                title={t("panel.desktopLyricStyle.color")}
                            />
                            <View
                                style={[
                                    styles.colorSwatch,
                                    { backgroundColor: color },
                                ]}
                            />
                        </ListItem>

                        {/* 译文颜色 */}
                        <ListItem
                            withHorizontalPadding
                            onPress={() => {
                                hidePanel();
                                showPanel("ColorPicker", {
                                    defaultColor: translationColor,
                                    closePanelWhenSelected: false,
                                    onSelected: (selected: Color) => {
                                        const hex = selected.hex().toString();
                                        setTranslationColor(hex);
                                        Config.setConfig("lyric.desktopTranslationColor", hex);
                                        pushStyle({ translationColor: hex });
                                        showPanel("DesktopLyricStyle");
                                    },
                                });
                            }}>
                            <ListItem.Content
                                title={t("panel.desktopLyricStyle.translationColor")}
                            />
                            <View
                                style={[
                                    styles.colorSwatch,
                                    { backgroundColor: translationColor },
                                ]}
                            />
                        </ListItem>

                        {/* 字号 */}
                        <View style={styles.sliderBlock}>
                            <ThemeText style={styles.label}>
                                {t("panel.desktopLyricStyle.fontSize")}（{Math.round(fontSize)}）
                            </ThemeText>
                            <Slider
                                style={styles.slider}
                                minimumTrackTintColor={colors.primary}
                                maximumTrackTintColor={colors.placeholder}
                                thumbTintColor={colors.primary}
                                minimumValue={11}
                                maximumValue={32}
                                step={1}
                                value={fontSize}
                                onValueChange={val => {
                                    setFontSize(val);
                                    Config.setConfig("lyric.desktopFontSize", val);
                                    pushStyle({ fontSize: val });
                                }}
                            />
                        </View>

                        {/* 透明度 */}
                        <View style={styles.sliderBlock}>
                            <ThemeText style={styles.label}>
                                {t("panel.desktopLyricStyle.opacity")}（
                                {Math.round(opacity * 100)}%）
                            </ThemeText>
                            <Slider
                                style={styles.slider}
                                minimumTrackTintColor={colors.primary}
                                maximumTrackTintColor={colors.placeholder}
                                thumbTintColor={colors.primary}
                                minimumValue={0.15}
                                maximumValue={1}
                                step={0.01}
                                value={opacity}
                                onValueChange={val => {
                                    setOpacity(val);
                                    Config.setConfig("lyric.desktopOpacity", val);
                                    pushStyle({ opacity: val });
                                }}
                            />
                        </View>

                        {/* 歌词宽度：长句折行位置由它决定 */}
                        <View style={styles.sliderBlock}>
                            <ThemeText style={styles.label}>
                                {t("panel.desktopLyricStyle.width")}（
                                {Math.round(width * 100)}%）
                            </ThemeText>
                            <Slider
                                style={styles.slider}
                                minimumTrackTintColor={colors.primary}
                                maximumTrackTintColor={colors.placeholder}
                                thumbTintColor={colors.primary}
                                minimumValue={0.45}
                                maximumValue={1}
                                step={0.01}
                                value={width}
                                onValueChange={val => {
                                    setWidth(val);
                                    Config.setConfig("lyric.desktopWidth", val);
                                    LyricUtil.setStatusBarLyricWidth(val);
                                }}
                            />
                        </View>

                        {/* 单排 / 双排 */}
                        <ListItem
                            withHorizontalPadding
                            onPress={() => {
                                const next = !dualLine;
                                setDualLine(next);
                                Config.setConfig("lyric.desktopDualLine", next);
                                LyricUtil.setShowTranslation(next);
                            }}>
                            <ListItem.Content
                                title={t("panel.desktopLyricStyle.dual")}
                                description={t("panel.desktopLyricStyle.dualHint")}
                            />
                            <ThemeSwitch
                                value={dualLine}
                                onValueChange={val => {
                                    setDualLine(val);
                                    Config.setConfig("lyric.desktopDualLine", val);
                                    LyricUtil.setShowTranslation(val);
                                }}
                            />
                        </ListItem>

                        <ThemeText
                            style={[
                                styles.hint,
                                { color: palette.textSecondary },
                            ]}>
                            {t("panel.desktopLyricStyle.hint")}
                        </ThemeText>
                    </View>
                </View>
            )}
        />
    );
}

const styles = StyleSheet.create({
    body: {
        width: "100%",
    },
    content: {
        width: "100%",
        paddingTop: rpx(16),
    },
    colorSwatch: {
        width: rpx(40),
        height: rpx(40),
        borderRadius: rpx(12),
        borderWidth: rpx(2),
        borderColor: "rgba(0,0,0,0.08)",
    },
    sliderBlock: {
        paddingHorizontal: rpx(24),
        paddingVertical: rpx(16),
    },
    label: {
        marginBottom: rpx(12),
    },
    slider: {
        width: "100%",
        height: rpx(40),
    },
    hint: {
        marginTop: rpx(24),
        marginHorizontal: rpx(24),
        fontSize: rpx(22),
        lineHeight: rpx(34),
    },
});
