import React from "react";
import { StyleSheet, Text, View } from "react-native";
import rpx from "@/utils/rpx";
import { useNavigation } from "@react-navigation/native";
import Tag from "@/components/base/tag";
import { fontSizeConst, fontWeightConst } from "@/constants/uiConst";
import Share from "react-native-share";
import { B64Asset } from "@/constants/assetsConst";
import IconButton from "@/components/base/iconButton";
import { useCurrentMusic } from "@/core/trackPlayer";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";

export default function NavBar() {
    const navigation = useNavigation();
    const musicItem = useCurrentMusic();
    const fg = usePlayerForeground();
    // const {showShare} = useShare();

    return (
        <View style={styles.container}>
            <IconButton
                name="arrow-left"
                sizeType={"normal"}
                color={fg.primary}
                style={styles.button}
                onPress={() => {
                    navigation.goBack();
                }}
            />
            <View style={styles.headerContent}>
                <Text
                    numberOfLines={1}
                    style={[styles.headerTitleText, { color: fg.primary }]}>
                    {musicItem?.title ?? "--"}
                </Text>
                <View style={styles.headerDesc}>
                    <Text
                        style={[styles.headerArtistText, { color: fg.secondary }]}
                        numberOfLines={1}>
                        {musicItem?.artist}
                    </Text>
                    {musicItem?.platform ? (
                        <Tag
                            tagName={musicItem.platform}
                            containerStyle={{ backgroundColor: fg.dim }}
                            style={[styles.tagText, { color: fg.primary }]}
                        />
                    ) : null}
                </View>
            </View>
            <IconButton
                name="share"
                color={fg.primary}
                sizeType="normal"
                style={styles.button}
                onPress={async () => {
                    try {
                        await Share.open({
                            type: "image/jpeg",
                            title: "FreeTune - 插件化免费音乐播放器",
                            message: "FreeTune - 插件化免费音乐播放器",
                            url: B64Asset.share,
                            subject: "FreeTune 分享",
                        });
                    } catch {}
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: "100%",
        height: rpx(150),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    button: {
        marginHorizontal: rpx(24),
    },
    headerContent: {
        flex: 1,
        height: rpx(150),
        justifyContent: "center",
        alignItems: "center",
    },
    headerTitleText: {
        fontWeight: fontWeightConst.semibold,
        fontSize: fontSizeConst.title,
        marginBottom: rpx(12),
        includeFontPadding: false,
    },
    headerDesc: {
        height: rpx(32),
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(40),
    },
    headerArtistText: {
        fontSize: fontSizeConst.subTitle,
        includeFontPadding: false,
    },
    tagText: {},
});
