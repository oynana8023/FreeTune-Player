import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import DeviceInfo from "react-native-device-info";

import Divider from "@/components/base/divider";
import LinkText from "@/components/base/linkText";
import ThemeText from "@/components/base/themeText";
import useCheckUpdate from "@/hooks/useCheckUpdate.ts";
import useOrientation from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";
import { shareDiagnostics } from "@/utils/exportDiagnostics";

/**
 * 关于页（FreeTune 二创版）
 *
 * 项目性质：基于 maotoumao/MusicFree 开源源码的二次创作。
 * 只说明「在原版基础上做了哪些美化与拓展」，不罗列具体技术栈或基础功能，
 * 避免把寻常实现包装成亮点。上游署名与出处按 AGPL-3.0 保留（法律要求）。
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
                <ThemeText style={style.margin} onPress={() => {
                    shareDiagnostics().catch(() => {}); 
                }}>
                    导出诊断日志（反馈问题时附上）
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
                    源码进行的<ThemeText fontWeight="bold">二次创作</ThemeText>
                    。我们在原版基础上重新设计了界面 UI、拓展了榜单等功能板块，并统一美化了字体与视觉呈现。
                </ThemeText>
                <ThemeText style={style.content}>
                    项目仓库：
                    <LinkText linkTo="https://github.com/oynana8023/FreeTune-Player">
                        github.com/oynana8023/FreeTune-Player
                    </LinkText>
                    ，问题反馈与新版本发布都在这里。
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
    scrollView: {
        flex: 1,
        paddingHorizontal: rpx(24),
        paddingVertical: rpx(48),
    },
    scrollViewContainer: {
        paddingBottom: rpx(96),
    },
});
