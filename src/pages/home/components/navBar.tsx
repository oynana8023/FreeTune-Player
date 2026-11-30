import { ROUTE_PATH } from "@/core/router";
import { useNavigation, useTheme } from "@react-navigation/native";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import useColors from "@/hooks/useColors";
import ThemeText from "@/components/base/themeText";
import Color from "color";
import IconButton from "@/components/base/iconButton";
import Icon from "@/components/base/icon.tsx";
import { useI18N } from "@/core/i18n";
import { glassSurface, softShadow, radius, spacing, MAX_CONTENT_WIDTH } from "@/constants/uiTokens";
import { useBreakpoint } from "@/hooks/useOrientation";

/**
 * 首页顶栏（FreeTune Community · 概念版风格样板）
 *
 * 设计要点：
 * - 玻璃拟态搜索栏：半透明 + 细边框 + 柔和阴影 + 胶囊圆角
 * - 响应式：宽屏（折叠内屏/阔直板/平板）下内容居中并限制最大宽度
 * - 克制留白，去掉多余装饰
 */
export default function NavBar() {
    const navigation = useNavigation<any>();
    const colors = useColors();
    const { t } = useI18N();
    const { dark } = useTheme();
    const breakpoint = useBreakpoint();
    const isWide = breakpoint !== "compact";

    // 深色模式用白色低透明度做透亮玻璃；浅色模式用深灰低透明度
    const glassTint = dark ? "#FFFFFF" : "#000000";

    return (
        <View style={styles.appbar}>
            <View
                style={[
                    styles.content,
                    isWide && styles.wideContent,
                ]}>
                <IconButton
                    accessibilityLabel={t("home.openSidebar.a11y")}
                    name="bars-3"
                    style={styles.menu}
                    color={colors.text}
                    onPress={() => {
                        navigation?.openDrawer();
                    }}
                />

                <Pressable
                    style={[
                        styles.searchBar,
                        glassSurface(glassTint, 0.1),
                        softShadow,
                    ]}
                    accessible
                    accessibilityLabel={t("home.clickToSearch")}
                    onPress={() => {
                        navigation.navigate(ROUTE_PATH.SEARCH_PAGE);
                    }}>
                    <Icon
                        accessible={false}
                        name="magnifying-glass"
                        size={rpx(30)}
                        color={Color(colors.text).alpha(0.65).toString()}
                    />
                    <ThemeText
                        accessible={false}
                        fontSize="subTitle"
                        style={styles.text}>
                        {t("home.clickToSearch")}
                    </ThemeText>
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    appbar: {
        backgroundColor: "transparent",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        minHeight: rpx(96),
        paddingVertical: spacing.xs,
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    wideContent: {
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: "center",
        width: "100%",
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
        height: rpx(76),
        borderRadius: radius.pill,
        paddingHorizontal: spacing.lg,
        marginHorizontal: spacing.md,
    },
    text: {
        marginLeft: spacing.sm,
        opacity: 0.65,
    },
    menu: {
        marginLeft: spacing.md,
    },
});
