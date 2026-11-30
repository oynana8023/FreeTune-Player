import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import DeviceInfo from "react-native-device-info";

import Divider from "@/components/base/divider";
import LinkText from "@/components/base/linkText";
import ThemeText from "@/components/base/themeText";
import useCheckUpdate from "@/hooks/useCheckUpdate.ts";
import useOrientation from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";

/**
 * 关于页（FreeTune Community）
 *
 * 原文件是上游作者的自我介绍（公众号 / B站 / 小红书 / 官网二维码），
 * 二次分发时必须替换：那些渠道不属于本项目，继续保留会误导用户。
 * 但 AGPL-3.0 要求保留原作者署名与代码出处，因此单独保留「代码出处」一节。
 */
export default function AboutSetting() {
    const checkAndShowResult = useCheckUpdate();
    const orientation = useOrientation();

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
                    FreeTune 是一个
                    <ThemeText fontWeight="bold">社区维护分支</ThemeText>
                    ，基于
                    <LinkText linkTo="https://github.com/maotoumao/MusicFree">
                        MusicFree
                    </LinkText>
                    的源码继续开发，
                    <ThemeText fontWeight="bold">
                        非官方版本，与原作者无任何关联
                    </ThemeText>
                    。原作者的代码与设计是整个项目的基础。
                </ThemeText>
                <ThemeText style={style.content}>
                    项目仓库：
                    <LinkText linkTo="https://github.com/oynana8023/FreeTune-Player">
                        github.com/oynana8023/FreeTune-Player
                    </LinkText>
                    ，问题反馈与版本发布都在这里。
                </ThemeText>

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
                    2. 打包、分发时请保留代码出处：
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

                <ThemeText style={style.content}>by FreeTune Community</ThemeText>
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
    scrollView: {
        flex: 1,
        paddingHorizontal: rpx(24),
        paddingVertical: rpx(48),
    },
    scrollViewContainer: {
        paddingBottom: rpx(96),
    },
});
