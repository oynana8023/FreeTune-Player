import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import DeviceInfo from "react-native-device-info";

import Divider from "@/components/base/divider";
import LinkText from "@/components/base/linkText";
import ThemeText from "@/components/base/themeText";
import { useConceptPalette } from "@/constants/conceptTokens";
import useCheckUpdate from "@/hooks/useCheckUpdate.ts";
import useOrientation from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";

/**
 * 关于页（FreeTune 独立二创版）
 *
 * 项目性质：基于 maotoumao/MusicFree 开源源码进行的二次创作 / 深度定制版本，
 * 不是上游的官方分支，也不是简单的"维护移植"，而是拥有独立设计语言与功能路线
 * 的衍生作品。上游作者的署名与代码出处按 AGPL-3.0 保留（法律要求，不可删除）。
 */
const FEATURES = [
    { title: "暖阳主题", desc: "奶油白底 · 杏橙主色 · 昼夜双形态，统一设计语言" },
    { title: "音乐时光机", desc: "统计你的收听时长、播放次数与音乐口味画像" },
    { title: "每日榜单", desc: "一路狂飙 / 今日尝鲜 / 大家都在听，每日上新" },
    { title: "应用内更新", desc: "发现新版本可直接下载安装，无需跳转浏览器" },
    { title: "响应式适配", desc: "折叠屏 / 平板 / 分屏自动重排布局" },
    { title: "插件化音源", desc: "播放与搜索能力由插件提供，自由安装、不内置音源" },
];

export default function AboutSetting() {
    const checkAndShowResult = useCheckUpdate();
    const orientation = useOrientation();
    const palette = useConceptPalette();

    return (
        <View
            style={[
                style.wrapper,
                orientation === "horizontal" ? style.row : null,
            ]}>
            <View
                style={[
                    style.header,
                    orientation === "horizontal" ? style.horizontalSize : null,
                ]}>
                <ThemeText fontSize="appbar" fontWeight="bold">
                    FreeTune
                </ThemeText>
                <ThemeText style={style.margin}>
                    {`版本 ${DeviceInfo.getVersion()}`}
                </ThemeText>
                <ThemeText style={style.margin} onPress={() => checkAndShowResult(true)}>
                    点击检查更新
                </ThemeText>
            </View>
            <ScrollView
                contentContainerStyle={style.scrollViewContainer}
                style={style.scrollView}>
                <ThemeText fontSize="title">关于本项目</ThemeText>
                <ThemeText style={style.content}>
                    FreeTune 是一款基于
                    <LinkText linkTo="https://github.com/maotoumao/MusicFree">
                        MusicFree
                    </LinkText>
                    开源源码进行
                    <ThemeText fontWeight="bold">二次创作与深度定制</ThemeText>
                    的免费音乐播放器。它拥有独立的「暖阳」设计语言、音乐时光机、
                    每日榜单与响应式布局，是一份功能和视觉都重新打磨过的
                    <ThemeText fontWeight="bold">衍生作品</ThemeText>
                    ，并非上游的官方版本。
                </ThemeText>
                <ThemeText style={style.content}>
                    项目仓库：
                    <LinkText linkTo="https://github.com/oynana8023/FreeTune-Player">
                        github.com/oynana8023/FreeTune-Player
                    </LinkText>
                    ，问题反馈与新版本发布都在这里。
                </ThemeText>

                <Divider style={style.content} />

                <ThemeText fontSize="title" style={style.sectionTitle}>
                    项目亮点
                </ThemeText>
                {FEATURES.map(f => (
                    <View key={f.title} style={style.featureRow}>
                        <View
                            style={[
                                style.featureDot,
                                { backgroundColor: palette.accent },
                            ]}
                        />
                        <View style={style.featureBody}>
                            <ThemeText fontWeight="bold" style={style.featureTitle}>
                                {f.title}
                            </ThemeText>
                            <ThemeText style={style.featureDesc}>{f.desc}</ThemeText>
                        </View>
                    </View>
                ))}

                <Divider style={style.content} />

                <ThemeText style={style.content}>
                    本软件完全免费，并基于{" "}
                    <ThemeText fontWeight="bold">AGPL-3.0 协议</ThemeText>{" "}
                    开源。二次开发与分发需遵守以下约定：
                </ThemeText>
                <ThemeText style={style.content}>
                    1. 二次分发版必须同样遵循 AGPL-3.0 协议，开源且免费
                </ThemeText>
                <ThemeText style={style.content}>
                    2. 打包、分发时请保留原作者署名与代码出处：
                    https://github.com/maotoumao/MusicFree
                </ThemeText>
                <ThemeText style={style.content}>
                    3. 修改后的软件造成的任何问题，由修改者自行承担
                </ThemeText>

                <Divider style={style.content} />

                <ThemeText style={style.content}>
                    本软件需要通过插件完成播放、搜索等功能。如果你从第三方获取插件，
                    <ThemeText fontWeight="bold">
                        请谨慎识别插件安全性
                    </ThemeText>
                    。插件及其产生的数据与本软件无关，请合理合法使用。
                </ThemeText>
                <ThemeText style={style.content}>
                    本软件不内置任何音乐内容，也不提供任何音源，仅作为本地播放器与插件容器使用。
                </ThemeText>

                <ThemeText style={style.content}>by FreeTune</ThemeText>
            </ScrollView>
        </View>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        flex: 1,
    },
    row: {
        flexDirection: "row",
    },
    header: {
        width: rpx(750),
        height: rpx(400),
        justifyContent: "center",
        alignItems: "center",
    },
    horizontalSize: {
        width: rpx(600),
        height: "100%",
    },
    margin: {
        marginTop: rpx(24),
    },
    content: {
        marginTop: rpx(24),
        lineHeight: rpx(48),
    },
    sectionTitle: {
        marginTop: rpx(12),
    },
    featureRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        marginTop: rpx(22),
    },
    featureDot: {
        width: rpx(12),
        height: rpx(12),
        borderRadius: rpx(6),
        marginTop: rpx(14),
        marginRight: rpx(18),
    },
    featureBody: {
        flex: 1,
    },
    featureTitle: {
        fontSize: rpx(28),
        lineHeight: rpx(40),
    },
    featureDesc: {
        fontSize: rpx(23),
        lineHeight: rpx(36),
        marginTop: rpx(2),
    },
    scrollView: {
        flex: 1,
        paddingHorizontal: rpx(24),
        paddingVertical: rpx(48),
    },
    scrollViewContainer: {
        paddingBottom: rpx(96),
    },
});
