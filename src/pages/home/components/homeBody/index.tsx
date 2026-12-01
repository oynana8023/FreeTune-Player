import React from "react";
import { StyleSheet, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { useBreakpoint } from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";

import Banner from "./banner";
import QuickEntries from "./quickEntries";

/**
 * 首页主体（发现页）
 *
 * 只保留 Banner + 圆形快捷入口。
 * 「继续收听」「我的歌单 / 收藏歌单」已迁到「我的」页面，首页不再重复展示。
 * 后续发现内容（推荐 / 榜单等）可在此继续叠加。
 */
export default function HomeBody() {
    const breakpoint = useBreakpoint();
    const isWide = breakpoint !== "compact";

    return (
        <ScrollView
            style={styles.flex1}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            <View style={[styles.inner, isWide ? styles.innerWide : null]}>
                <Banner />
                <QuickEntries />
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    flex1: {
        flex: 1,
    },
    scrollContent: {
        // 底部留白交给 TabBar 之外的 MusicBar，这里只保留基础呼吸感
        paddingBottom: rpx(32),
    },
    inner: {
        width: "100%",
    },
    innerWide: {
        // 折叠展开 / 平板上避免内容横向拉得过散
        maxWidth: rpx(1160),
        alignSelf: "center",
    },
});
