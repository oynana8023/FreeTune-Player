import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import Icon from "@/components/base/icon";
import { useConceptPalette } from "@/constants/conceptTokens";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import {
    ensureBannerSongs,
    getBannerSongsSync,
} from "@/utils/surpriseSongs";
import { useDiscoverDataVersion } from "@/utils/discoverPrefetch";
import rpx from "@/utils/rpx";

/**
 * 首页黄昏 Banner（暖阳主题 · 歌曲推荐版）
 *
 * 左侧仍是品牌文案，右侧新增玻璃质感的「歌曲推荐」小卡：
 * 从全部排行榜随机抽出的榜单里取前 3 首展示（数据与「每日惊喜」页同源）。
 * 点击整张卡进入「每日惊喜」页——随机 30 首，惊喜感拉满。
 */
interface IProps {
    /** 递增令牌，变化时强制重新拉歌；首页下拉刷新时传入 */
    refreshToken?: number;
    /** 本轮刷新结束（含失败）后回调 */
    onRefreshDone?: () => void;
}

export default function Banner({ refreshToken = 0, onRefreshDone }: IProps) {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    // 首屏直接读持久化缓存，秒出；无缓存时再后台拉取
    const [songs, setSongs] = useState<IMusic.IMusicItem[] | null>(
        () => getBannerSongsSync(3),
    );
    const dataVersion = useDiscoverDataVersion();

    // 后台刷新落地后自动重读内存快照（前台无需等待，数据到达即更新）
    useEffect(() => {
        if (dataVersion > 0) {
            const latest = getBannerSongsSync(3);
            if (latest?.length) setSongs(latest);
        }
    }, [dataVersion]);

    useEffect(() => {
        let alive = true;
        const notify = refreshToken > 0;
        // 下拉刷新强制走网络；冷启动仅读缓存（ensure 内部按新鲜度决定是否后台刷新）
        ensureBannerSongs(3, refreshToken > 0)
            .then(list => {
                if (alive && list.length) {
                    setSongs(list);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (alive && notify) onRefreshDone?.();
            });
        return () => {
            alive = false;
        };
    }, [refreshToken]);

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="每日惊喜，随机推荐歌曲"
            onPress={() => navigate(ROUTE_PATH.SURPRISE_SONGS)}
            style={({ pressed }) => [
                styles.wrapper,
                { opacity: pressed ? 0.9 : 1 },
            ]}>
            <LinearGradient
                colors={palette.banner as unknown as string[]}
                locations={[0, 0.42, 0.74, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.15, y: 1 }}
                style={styles.banner}>
                {/* 落日 */}
                <View style={styles.sun} />
                {/* 远山剪影（两层） */}
                <View style={[styles.hill, styles.hillBack]} />
                <View style={[styles.hill, styles.hillFront]} />

                <View style={styles.copyRow}>
                    <View style={styles.copy}>
                        <View style={styles.kicker}>
                            <Icon
                                name="fire"
                                size={rpx(24)}
                                color="rgba(255,255,255,0.95)"
                            />
                            <Text style={styles.kickerText}>为你推荐</Text>
                        </View>
                        <Text style={styles.title}>听见好时光</Text>
                        <Text style={styles.sub}>
                            每天一点新旋律，治愈此刻的心情
                        </Text>
                        <View style={styles.cta}>
                            <Text style={styles.ctaText}>去听听</Text>
                            <Icon
                                name="play"
                                size={rpx(22)}
                                color="#C75F38"
                            />
                        </View>
                    </View>

                    {/* 右侧歌曲推荐小卡：玻璃质感，展示随机榜单前 3 首 */}
                    <View style={styles.songPanel}>
                        {songs === null ? (
                            <Text style={styles.panelLoading}>
                                正在挑选歌曲…
                            </Text>
                        ) : (
                            songs.map((song, index) => (
                                <View
                                    key={`${song.platform}-${song.id}`}
                                    style={styles.songRow}>
                                    <Text style={styles.songIndex}>
                                        {`${index + 1}.`}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={styles.songText}>
                                        {`${song.title}${
                                            song.artist
                                                ? `-${song.artist}`
                                                : ""
                                        }`}
                                    </Text>
                                </View>
                            ))
                        )}
                    </View>
                </View>
            </LinearGradient>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        paddingHorizontal: rpx(32),
        marginTop: rpx(8),
    },
    banner: {
        height: rpx(320),
        borderRadius: rpx(32),
        overflow: "hidden",
    },
    sun: {
        position: "absolute",
        right: rpx(56),
        top: rpx(40),
        width: rpx(96),
        height: rpx(96),
        borderRadius: rpx(48),
        backgroundColor: "rgba(255,246,228,0.9)",
    },
    hill: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
    },
    hillBack: {
        height: rpx(110),
        backgroundColor: "rgba(214,138,120,0.55)",
        borderTopLeftRadius: rpx(160),
        borderTopRightRadius: rpx(220),
        transform: [{ rotate: "-4deg" }],
    },
    hillFront: {
        height: rpx(76),
        backgroundColor: "rgba(178,104,92,0.6)",
        borderTopLeftRadius: rpx(200),
        borderTopRightRadius: rpx(140),
        transform: [{ rotate: "3deg" }],
    },
    copyRow: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        padding: rpx(30),
    },
    copy: {
        flex: 1,
        marginRight: rpx(20),
    },
    kicker: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        paddingHorizontal: rpx(14),
        paddingVertical: rpx(6),
        borderRadius: rpx(20),
        backgroundColor: "rgba(255,255,255,0.24)",
    },
    kickerText: {
        color: "#FFFFFF",
        fontSize: rpx(20),
        fontWeight: "600",
        marginLeft: rpx(6),
    },
    title: {
        color: "#FFFFFF",
        fontSize: rpx(44),
        fontWeight: "800",
        marginTop: rpx(16),
        textShadowColor: "rgba(120,70,50,0.28)",
        textShadowOffset: { width: 0, height: rpx(2) },
        textShadowRadius: rpx(6),
    },
    sub: {
        color: "rgba(255,255,255,0.92)",
        fontSize: rpx(22),
        marginTop: rpx(8),
    },
    cta: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        marginTop: rpx(20),
        paddingHorizontal: rpx(20),
        paddingVertical: rpx(10),
        borderRadius: rpx(24),
        backgroundColor: "rgba(255,255,255,0.94)",
    },
    ctaText: {
        color: "#C75F38",
        fontSize: rpx(22),
        fontWeight: "700",
        marginRight: rpx(8),
    },
    songPanel: {
        width: rpx(248),
        paddingVertical: rpx(18),
        paddingHorizontal: rpx(18),
        borderRadius: rpx(24),
        backgroundColor: "rgba(255,255,255,0.2)",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,255,255,0.35)",
        justifyContent: "center",
    },
    panelLoading: {
        color: "rgba(255,255,255,0.85)",
        fontSize: rpx(22),
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: rpx(10),
    },
    songIndex: {
        color: "rgba(255,255,255,0.85)",
        fontSize: rpx(22),
        fontWeight: "700",
        width: rpx(34),
    },
    songText: {
        flex: 1,
        color: "#FFFFFF",
        fontSize: rpx(22),
        fontWeight: "600",
        textShadowColor: "rgba(120,70,50,0.22)",
        textShadowOffset: { width: 0, height: rpx(1) },
        textShadowRadius: rpx(4),
    },
});
