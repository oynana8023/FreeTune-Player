import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import StatusBar from "@/components/base/statusBar";
import IconButton from "@/components/base/iconButton";
import globalStyle from "@/constants/globalStyle";
import { useCurrentMusic } from "@/core/trackPlayer";
import rpx from "@/utils/rpx";
import Background from "@/pages/musicDetail/components/background";
import Bottom from "@/pages/musicDetail/components/bottom";
import Lyric from "@/pages/musicDetail/components/content/lyric";
import usePlayerForeground from "@/pages/musicDetail/hooks/usePlayerForeground";

/**
 * 独立歌词页（暖阳主题）
 *
 * 播放页点击唱片进入，专门看歌词：模糊封面背景 + 全屏歌词 + 底部播放控制。
 * 直接复用播放页的 Lyric / Bottom / Background / 前景色，功能与播放页完全一致，
 * 不重复造轮子；返回-gated 由 navigation.goBack 完成，点歌词也可返回。
 */
export default function LyricDetail() {
    const navigation = useNavigation();
    const fg = usePlayerForeground();
    const musicItem = useCurrentMusic();

    return (
        <>
            <Background />
            <SafeAreaView style={globalStyle.fwflex1}>
                <StatusBar backgroundColor="transparent" />
                <View style={styles.header}>
                    <IconButton
                        name="arrow-left"
                        sizeType="normal"
                        color={fg.primary}
                        onPress={() => navigation.goBack()}
                    />
                    <View style={styles.headerText}>
                        <Text
                            numberOfLines={1}
                            style={[styles.song, { color: fg.primary }]}>
                            {musicItem?.title ?? "--"}
                        </Text>
                        <Text
                            numberOfLines={1}
                            style={[styles.artist, { color: fg.secondary }]}>
                            {musicItem?.artist ?? ""}
                        </Text>
                    </View>
                    <Text style={[styles.label, { color: fg.dim }]}>歌词</Text>
                </View>
                <View style={styles.lyricArea}>
                    <Lyric onTurnPageClick={() => navigation.goBack()} />
                </View>
                <Bottom />
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    header: {
        height: rpx(150),
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(24),
    },
    headerText: {
        flex: 1,
        alignItems: "center",
    },
    song: {
        fontSize: rpx(32),
        fontWeight: "600",
    },
    artist: {
        fontSize: rpx(22),
        marginTop: rpx(4),
    },
    label: {
        fontSize: rpx(22),
        minWidth: rpx(60),
        textAlign: "right",
    },
    lyricArea: {
        flex: 1,
    },
});
