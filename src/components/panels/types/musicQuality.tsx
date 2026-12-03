import React, { Fragment } from "react";
import { Pressable, StyleSheet } from "react-native";
import rpx from "@/utils/rpx";
import ThemeText from "@/components/base/themeText";
import Icon from "@/components/base/icon";
import useColors from "@/hooks/useColors";

import { qualityKeys, qualityText } from "@/utils/qualities";
import { sizeFormatter } from "@/utils/fileUtils";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PanelBase from "../base/panelBase";
import { ScrollView } from "react-native-gesture-handler";
import { hidePanel } from "../usePanel";
import Divider from "@/components/base/divider";
import PanelHeader from "../base/panelHeader";
import { useI18N } from "@/core/i18n";
import { useMusicQuality } from "@/core/trackPlayer";
import Toast from "@/utils/toast";

interface IMusicQualityProps {
    type?: "play" | "download";
    /** 歌曲信息 */
    musicItem: IMusic.IMusicItem;
    /** 点击回调；返回 false 表示切换失败，面板会给出提示 */
    onQualityPress: (
        quality: IMusic.IQualityKey,
        musicItem: IMusic.IMusicItem,
    ) => boolean | void | Promise<boolean | void>;
}

export default function MusicQuality(props: IMusicQualityProps) {
    const safeAreaInsets = useSafeAreaInsets();
    const i18n = useI18N();
    const colors = useColors();
    // 播放场景标记当前生效音质；下载场景不使用
    const currentQuality = useMusicQuality();

    const { musicItem, onQualityPress, type = "play" } = props ?? {};

    return (
        <PanelBase
            height={rpx(520)}
            renderBody={() => (
                <>
                    <PanelHeader
                        title={i18n.t("panel.musicQuality.title", {
                            type:
                                type === "play"
                                    ? i18n.t("common.play")
                                    : i18n.t("common.download"),
                        })}
                        hideButtons
                    />
                    <Divider />

                    <ScrollView
                        style={[
                            style.body,
                            {
                                marginBottom: safeAreaInsets.bottom,
                            },
                        ]}>
                        {qualityKeys.map(key => {
                            const isCurrent =
                                type === "play" && key === currentQuality;
                            return (
                                <Fragment key={`frag-${key}`}>
                                    <Pressable
                                        key={`btn-${key}`}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: isCurrent }}
                                        style={style.item}
                                        onPress={async () => {
                                            hidePanel();
                                            const result =
                                                await onQualityPress(
                                                    key,
                                                    musicItem,
                                                );
                                            if (result === false) {
                                                Toast.warn(
                                                    i18n.t(
                                                        "toast.currentQualityNotAvailableForCurrentMusic",
                                                    ),
                                                );
                                            }
                                        }}>
                                        <ThemeText
                                            color={
                                                isCurrent
                                                    ? colors.primary
                                                    : undefined
                                            }
                                            fontWeight={
                                                isCurrent ? "bold" : undefined
                                            }>
                                            {qualityText[key]}{" "}
                                            {musicItem.qualities?.[key]?.size
                                                ? `(${sizeFormatter(
                                                      musicItem.qualities[key]
                                                          .size!,
                                                )})`
                                                : ""}
                                        </ThemeText>
                                        {isCurrent && (
                                            <Icon
                                                name="check"
                                                color={colors.primary}
                                                size={rpx(32)}
                                            />
                                        )}
                                    </Pressable>
                                </Fragment>
                            );
                        })}
                    </ScrollView>
                </>
            )}
        />
    );
}

const style = StyleSheet.create({
    header: {
        width: rpx(750),
        flexDirection: "row",
        padding: rpx(24),
    },
    body: {
        flex: 1,
        paddingHorizontal: rpx(24),
    },
    item: {
        height: rpx(96),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
});
