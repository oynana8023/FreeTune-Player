import React, { useCallback, useEffect, useState } from "react";
import {FlatList, Pressable, StyleSheet, View} from "react-native";

import AppBar from "@/components/base/appBar";
import ConceptBackground from "@/components/base/conceptBackground";
import Icon from "@/components/base/icon";
import Loading from "@/components/base/loading";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import { useConceptPalette } from "@/constants/conceptTokens";
import globalStyle from "@/constants/globalStyle";
import PluginManager from "@/core/pluginManager";
import TrackPlayer from "@/core/trackPlayer";
import {
    fetchSurpriseSongs,
    getBannerSongsSync,
} from "@/utils/surpriseSongs";
import { useDiscoverDataVersion } from "@/utils/discoverPrefetch";
import rpx from "@/utils/rpx";
import MusicBar from "@/components/musicBar";
import Text from "@/components/base/appText";

/**
 * 每日惊喜：从所有排行榜随机抽取的 30 首歌。
 *
 * 随机才有惊喜——每次「换一批」重新抽；点单曲即从该曲开始播放整份列表。
 * Banner 顶部的 3 首推荐歌与本页共用同一份持久化缓存，
 * 从 Banner 点进来不会「货不对板」，且冷启动秒出。
 */
export default function SurpriseSongs() {
    const palette = useConceptPalette();

    // 首屏直接读持久化缓存（最多 30 首），进入页面秒出
    const [songs, setSongs] = useState<IMusic.IMusicItem[] | null>(
        () => getBannerSongsSync(30),
    );
    const [noPlugin, setNoPlugin] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const dataVersion = useDiscoverDataVersion();

    // 后台刷新落地后自动重读缓存更新列表（前台无需等待）
    useEffect(() => {
        if (dataVersion > 0) {
            const latest = getBannerSongsSync(30);
            if (latest?.length) setSongs(latest);
        }
    }, [dataVersion]);

    const refresh = useCallback(async (force = false) => {
        if (!PluginManager.getSortedPluginsWithAbility("getTopLists").length) {
            setNoPlugin(true);
            setSongs([]);
            return;
        }
        setNoPlugin(false);
        setRefreshing(true);
        try {
            const list = await fetchSurpriseSongs(30, force);
            setSongs(list);
        } catch {
            setSongs([]);
        } finally {
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        // 非强制：命中缓存直接用，仅过期时后台刷新
        refresh(false);
    }, [refresh]);

    const playAll = () => {
        if (songs?.length) {
            TrackPlayer.playWithReplacePlayList(songs[0], songs);
        }
    };

    const renderSong = (
        item: IMusic.IMusicItem,
        index: number,
    ) => {
        const topThree = index < 3;
        return (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.title}，${item.artist ?? "未知歌手"}`}
                onPress={() => {
                    if (songs?.length) {
                        TrackPlayer.playWithReplacePlayList(item, songs);
                    }
                }}
                style={({ pressed }) => [
                    styles.songRow,
                    {
                        backgroundColor: palette.surfaceGlass,
                        borderColor: palette.divider,
                        opacity: pressed ? 0.7 : 1,
                    },
                ]}>
                <Text
                    style={[
                        styles.songIndex,
                        {
                            color: topThree ? palette.accent : palette.textTertiary,
                        },
                    ]}>
                    {index + 1}
                </Text>
                <View style={styles.songInfo}>
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.songTitle,
                            { color: topThree ? palette.accent : palette.text },
                        ]}>
                        {item.title}
                    </Text>
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.songArtist,
                            { color: palette.textTertiary },
                        ]}>
                        {item.artist ?? "未知歌手"}
                    </Text>
                </View>
                <Icon
                    name="play"
                    size={rpx(28)}
                    color={palette.textTertiary}
                />
            </Pressable>
        );
    };

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <StatusBar />
            <AppBar withStatusBar>每日惊喜</AppBar>
            <View style={styles.headerCard}>
                <Text style={[styles.headerSub, { color: palette.textSecondary }]}>
                    从全部排行榜随机抽取的 30 首歌，每次都不一样
                </Text>
                <View style={styles.headerActions}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="播放全部"
                        onPress={playAll}
                        disabled={!songs?.length}
                        style={({ pressed }) => [
                            styles.btnPrimary,
                            {
                                backgroundColor: palette.accent,
                                opacity: !songs?.length || pressed ? 0.55 : 1,
                            },
                        ]}>
                        <Icon name="play" size={rpx(26)} color="#FFFFFF" />
                        <Text style={styles.btnPrimaryText}>播放全部</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="换一批"
                        onPress={() => refresh(true)}
                        disabled={refreshing || noPlugin}
                        style={({ pressed }) => [
                            styles.btnGhost,
                            {
                                borderColor: palette.divider,
                                opacity: refreshing || pressed ? 0.6 : 1,
                            },
                        ]}>
                        <Icon
                            name="shuffle"
                            size={rpx(26)}
                            color={palette.accent}
                        />
                        <Text
                            style={[
                                styles.btnGhostText,
                                { color: palette.accent },
                            ]}>
                            换一批
                        </Text>
                    </Pressable>
                </View>
            </View>

            {songs === null ? (
                <Loading />
            ) : noPlugin ? (
                <Text
                    style={[styles.emptyTip, { color: palette.textTertiary }]}>
                    先去「侧边栏-插件管理」安装音乐源插件吧
                </Text>
            ) : songs.length === 0 ? (
                <Text
                    style={[styles.emptyTip, { color: palette.textTertiary }]}>
                    这批没抽到歌，点上面「换一批」再试一次
                </Text>
            ) : (
                <FlatList
                    data={songs}
                    keyExtractor={(item, index) =>
                        `${index}-${item.platform}-${item.id}`
                    }
                    renderItem={({ item, index }) => renderSong(item, index)}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                />
            )}
            <View style={styles.bar}>
                <MusicBar />
            </View>
        </VerticalSafeAreaView>
    );
}

const styles = StyleSheet.create({
    headerCard: {
        paddingHorizontal: rpx(32),
        paddingTop: rpx(16),
        paddingBottom: rpx(8),
    },
    headerSub: {
        fontSize: rpx(24),
    },
    headerActions: {
        flexDirection: "row",
        marginTop: rpx(20),
    },
    btnPrimary: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(28),
        paddingVertical: rpx(14),
        borderRadius: rpx(30),
        marginRight: rpx(20),
    },
    btnPrimaryText: {
        color: "#FFFFFF",
        fontSize: rpx(24),
        fontWeight: "700",
        marginLeft: rpx(8),
    },
    btnGhost: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(28),
        paddingVertical: rpx(14),
        borderRadius: rpx(30),
        borderWidth: StyleSheet.hairlineWidth,
    },
    btnGhostText: {
        fontSize: rpx(24),
        fontWeight: "700",
        marginLeft: rpx(8),
    },
    listContent: {
        paddingHorizontal: rpx(32),
        paddingBottom: rpx(32),
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: rpx(18),
        paddingHorizontal: rpx(24),
        borderRadius: rpx(22),
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: rpx(14),
    },
    songIndex: {
        width: rpx(56),
        fontSize: rpx(32),
        fontWeight: "800",
    },
    songInfo: {
        flex: 1,
        marginRight: rpx(16),
    },
    songTitle: {
        fontSize: rpx(28),
        fontWeight: "600",
    },
    songArtist: {
        fontSize: rpx(22),
        marginTop: rpx(4),
    },
    emptyTip: {
        fontSize: rpx(26),
        textAlign: "center",
        marginTop: rpx(120),
        paddingHorizontal: rpx(48),
        lineHeight: rpx(40),
    },
    bar: {
        backgroundColor: "transparent",
    },
});
