import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Icon from "@/components/base/icon";
import ConceptIconButton from "@/components/base/conceptIconButton";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useI18N } from "@/core/i18n";
import { ROUTE_PATH } from "@/core/router";
import { useBreakpoint } from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";
import { useNavigation } from "@react-navigation/native";

/**
 * 首页顶栏（概念版）
 *
 * 原型是「问候语 + 大标题 + 右侧圆按钮 + 通栏搜索框」。
 * 上游只有一条搜索栏 + 汉堡菜单，信息层级太平，这里补上标题层级。
 *
 * 汉堡按钮保留：抽屉里有插件管理、主题等入口，是「开放音乐源」的唯一入口，
 * 概念版没有对应物，但不能删。
 */
export default function NavBar() {
    const navigation = useNavigation<any>();
    const palette = useConceptPalette();
    const { t } = useI18N();
    const breakpoint = useBreakpoint();
    const isWide = breakpoint !== "compact";

    return (
        <View style={styles.appbar}>
            <View
                style={[styles.content, isWide ? styles.wideContent : null]}>
                <ConceptIconButton
                    name="bars-3"
                    accessibilityLabel={t("home.openSidebar.a11y")}
                    onPress={() => {
                        navigation?.openDrawer();
                    }}
                />

                <View style={styles.titleGroup}>
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.greeting,
                            { color: palette.textSecondary },
                        ]}>
                        {getGreeting()}
                    </Text>
                    <Text
                        numberOfLines={1}
                        accessibilityRole="header"
                        style={[styles.title, { color: palette.text }]}>
                        发现音乐
                    </Text>
                </View>

                <ConceptIconButton
                    name="cog-8-tooth"
                    accessibilityLabel="设置"
                    onPress={() =>
                        navigation.navigate(ROUTE_PATH.SETTING, {
                            type: "basic",
                        })
                    }
                />
            </View>

            <View
                style={[
                    styles.searchWrapper,
                    isWide ? styles.wideContent : null,
                ]}>
                <Pressable
                    style={({ pressed }) => [
                        styles.searchBar,
                        {
                            backgroundColor: palette.surfaceGlass,
                            borderColor: palette.divider,
                            opacity: pressed ? 0.75 : 1,
                        },
                    ]}
                    accessible
                    accessibilityRole="search"
                    accessibilityLabel={t("home.clickToSearch")}
                    onPress={() => {
                        navigation.navigate(ROUTE_PATH.SEARCH_PAGE);
                    }}>
                    <Icon
                        accessible={false}
                        name="magnifying-glass"
                        size={rpx(30)}
                        color={palette.textTertiary}
                    />
                    <Text
                        accessible={false}
                        numberOfLines={1}
                        style={[
                            styles.searchText,
                            { color: palette.textTertiary },
                        ]}>
                        {t("home.clickToSearch")}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}

/** 按时段问候，避免千篇一律的「你好」 */
function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 6) {
        return "夜深了";
    }
    if (hour < 11) {
        return "早上好";
    }
    if (hour < 14) {
        return "中午好";
    }
    if (hour < 18) {
        return "下午好";
    }
    return "晚上好";
}

const styles = StyleSheet.create({
    appbar: {
        width: "100%",
        paddingTop: rpx(12),
        paddingBottom: rpx(8),
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(24),
    },
    wideContent: {
        maxWidth: rpx(1160),
        alignSelf: "center",
        width: "100%",
    },
    titleGroup: {
        flex: 1,
        marginHorizontal: rpx(20),
    },
    greeting: {
        fontSize: rpx(22),
        marginBottom: rpx(2),
    },
    title: {
        fontSize: rpx(46),
        fontWeight: "700",
        letterSpacing: rpx(1),
    },
    searchWrapper: {
        paddingHorizontal: rpx(24),
        marginTop: rpx(16),
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        height: rpx(80),
        borderRadius: rpx(40),
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: rpx(24),
    },
    searchText: {
        marginLeft: rpx(12),
        fontSize: rpx(26),
        flexShrink: 1,
    },
});
