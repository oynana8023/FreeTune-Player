import React from "react";
import { StyleSheet } from "react-native";
import settingTypes from "./settingTypes";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import ConceptBackground from "@/components/base/conceptBackground";
import { useParams } from "@/core/router";
import HorizontalSafeAreaView from "@/components/base/horizontalSafeAreaView.tsx";
import AppBar from "@/components/base/appBar";
import { useI18N } from "@/core/i18n";
import { useConceptPalette } from "@/constants/conceptTokens";

/**
 * 设置页（暖阳主题）
 *
 * 统一用暖阳顶栏：透明背景让顶部渐变透上来，暖棕文字，
 * 不再用上游那条实色橙条 appBar —— 那和本项目的奶油白 + 杏橙语言割裂。
 */
export default function Setting() {
    const { type } = useParams<"setting">();
    // 深链或未带 type 进入时兜底到基本设置，避免 settingItem 为 undefined 崩溃
    const settingItem = settingTypes[type] ?? settingTypes.basic;

    const { t } = useI18N();
    const palette = useConceptPalette();

    return (
        <SafeAreaView edges={["bottom", "top"]} style={style.wrapper}>
            <ConceptBackground ratio={0.26} />
            <StatusBar backgroundColor="transparent" />
            {settingItem.showNav === false ? null : (
                <AppBar
                    backgroundColor="transparent"
                    color={palette.text}>
                    {t(settingItem.i18nKey as any)}
                </AppBar>
            )}

            {type === "plugin" ? (
                <settingItem.component />
            ) : (
                <HorizontalSafeAreaView style={style.wrapper}>
                    <settingItem.component />
                </HorizontalSafeAreaView>
            )}
        </SafeAreaView>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        flex: 1,
    },
});
