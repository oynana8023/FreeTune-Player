import IconTextButton from "@/components/base/iconTextButton";
import ThemeText from "@/components/base/themeText";
import repeatModeConst from "@/constants/repeatModeConst";
import { useI18N } from "@/core/i18n";
import TrackPlayer, { usePlayList, useRepeatMode } from "@/core/trackPlayer";
import delay from "@/utils/delay";
import rpx from "@/utils/rpx";
import React from "react";
import { InteractionManager, StyleSheet, View } from "react-native";

/**
 * 播放列表面板头部（新布局）
 *
 * 左：当前播放 + 副标题；右：循环 / 清空 / 收起。
 */
export default function Header() {
    const repeatMode = useRepeatMode();
    const playList = usePlayList();
    const { t } = useI18N();

    return (
        <View style={style.wrapper}>
            <View style={style.titleGroup}>
                <ThemeText
                    style={style.headerText}
                    fontSize="title"
                    fontWeight="bold">
                    {t("panel.playList.title")}
                </ThemeText>
                <ThemeText
                    style={style.subtitle}
                    fontSize="description"
                    fontColor="textSecondary">
                    {`私人专属好歌 · ${playList.length} 首`}
                </ThemeText>
            </View>

            <View style={style.actions}>
                <IconTextButton
                    onPress={() => {
                        InteractionManager.runAfterInteractions(async () => {
                            await delay(20, false);
                            TrackPlayer.toggleRepeatMode();
                        });
                    }}
                    icon={repeatModeConst[repeatMode].icon}
                />
                <IconTextButton
                    icon="trash-outline"
                    onPress={() => TrackPlayer.clearPlayList()}
                />
            </View>
        </View>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: rpx(750),
        height: rpx(120),
        paddingHorizontal: rpx(32),
        marginTop: rpx(12),
        marginBottom: rpx(8),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    titleGroup: {
        flex: 1,
    },
    headerText: {},
    subtitle: {
        marginTop: rpx(6),
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
    },
});
