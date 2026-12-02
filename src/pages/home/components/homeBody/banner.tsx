import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

import Icon from "@/components/base/icon";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import {
    ensureBannerSongs,
    getBannerSongsSync,
} from "@/utils/surpriseSongs";
import { useDiscoverDataVersion } from "@/utils/discoverPrefetch";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";

/**
 * 首页 Banner（暖阳主题 · 随时间变化的天空 · 歌曲推荐版）
 *
 * 天空场景按一天 24 小时动态切换：
 *   清晨日出 → 上午晴朗 → 中午当空 → 午后暖阳 → 黄昏落日 → 夜晚星月。
 * 每 60 秒重新判定一次时段，App 常开也会随时间推移自动切换。
 * 左侧品牌文案 + 右侧玻璃质感「歌曲推荐」小卡（随机榜单前三首）。
 * 点击整张卡进入「每日惊喜」页。
 */

interface IProps {
    refreshToken?: number;
    onRefreshDone?: () => void;
}

interface TimeScene {
    key: string;
    /** 天空渐变（远天 → 霞光 → 暖光 → 近地） */
    sky: [string, string, string, string];
    /** 太阳/月亮颜色 */
    orb: string;
    /** 光晕颜色 */
    glow: string;
    /** 天体位置：orbTop 为 rpx，orbLeft 为百分比(0-100) */
    orbTop: number;
    orbLeft: number;
    orbSize: number;
    /** 是否星夜（显示星星、天体呈月亮） */
    night: boolean;
    hillBack: string;
    hillFront: string;
    /** 随时段变化的副标题 */
    subtitle: string;
}

// 时段场景表（覆盖 0-23 点）
const SCENES: Record<string, TimeScene> = {
    dawn: {
        key: "dawn",
        sky: ["#8FB8C9", "#F3BFA4", "#F8D5AE", "#FCE9D2"],
        orb: "rgba(255,238,205,0.95)",
        glow: "rgba(255,220,170,0.35)",
        orbTop: 92,
        orbLeft: 76,
        orbSize: 84,
        night: false,
        hillBack: "rgba(214,150,128,0.5)",
        hillFront: "rgba(176,116,104,0.55)",
        subtitle: "清晨第一缕旋律，唤醒好心情",
    },
    morning: {
        key: "morning",
        sky: ["#8FC7E8", "#BBDCEC", "#EFDBBB", "#FBECD6"],
        orb: "rgba(255,248,224,0.96)",
        glow: "rgba(255,236,180,0.32)",
        orbTop: 54,
        orbLeft: 78,
        orbSize: 88,
        night: false,
        hillBack: "rgba(170,190,180,0.45)",
        hillFront: "rgba(140,166,158,0.5)",
        subtitle: "暖阳正好，来点轻快的旋律",
    },
    noon: {
        key: "noon",
        sky: ["#63A9E6", "#93C5EC", "#C6E3F4", "#ECF6FB"],
        orb: "rgba(255,252,235,0.98)",
        glow: "rgba(255,246,200,0.38)",
        orbTop: 30,
        orbLeft: 80,
        orbSize: 92,
        night: false,
        hillBack: "rgba(150,186,178,0.45)",
        hillFront: "rgba(118,160,152,0.5)",
        subtitle: "阳光正好，让音乐填满此刻",
    },
    afternoon: {
        key: "afternoon",
        sky: ["#7FB8DE", "#E6C89E", "#F1D4A9", "#FBE7C9"],
        orb: "rgba(255,244,214,0.96)",
        glow: "rgba(255,224,168,0.34)",
        orbTop: 62,
        orbLeft: 77,
        orbSize: 88,
        night: false,
        hillBack: "rgba(198,158,132,0.5)",
        hillFront: "rgba(166,124,104,0.55)",
        subtitle: "慵懒时光，让旋律慢慢流淌",
    },
    dusk: {
        key: "dusk",
        sky: ["#7FB4C7", "#EFA989", "#F6C9A0", "#FBE3C6"],
        orb: "rgba(255,240,214,0.92)",
        glow: "rgba(255,206,150,0.32)",
        orbTop: 88,
        orbLeft: 75,
        orbSize: 92,
        night: false,
        hillBack: "rgba(214,138,120,0.55)",
        hillFront: "rgba(178,104,92,0.6)",
        subtitle: "落日余晖，治愈此刻的心情",
    },
    night: {
        key: "night",
        sky: ["#262946", "#443A60", "#6E5270", "#A8746C"],
        orb: "rgba(255,250,232,0.95)",
        glow: "rgba(255,246,214,0.22)",
        orbTop: 40,
        orbLeft: 79,
        orbSize: 76,
        night: true,
        hillBack: "rgba(74,66,94,0.66)",
        hillFront: "rgba(52,46,68,0.72)",
        subtitle: "夜色温柔，陪你听一首歌",
    },
};

/** 根据小时返回时段 key */
function sceneKeyForHour(hour: number): string {
    if (hour >= 5 && hour < 8) return "dawn";
    if (hour >= 8 && hour < 11) return "morning";
    if (hour >= 11 && hour < 14) return "noon";
    if (hour >= 14 && hour < 17) return "afternoon";
    if (hour >= 17 && hour < 20) return "dusk";
    return "night"; // 20:00 - 次日 5:00
}

export default function Banner({ refreshToken = 0, onRefreshDone }: IProps) {
    const navigate = useNavigate();
    const [sceneKey, setSceneKey] = useState(() =>
        sceneKeyForHour(new Date().getHours()),
    );
    const scene = SCENES[sceneKey];

    // 每 60 秒重新判定时段：App 常开也会随时间推移自动切换天空
    useEffect(() => {
        const check = () => setSceneKey(sceneKeyForHour(new Date().getHours()));
        const timer = setInterval(check, 60 * 1000);
        return () => clearInterval(timer);
    }, []);

    // 首屏直接读持久化缓存，秒出；无缓存时再后台拉取
    const [songs, setSongs] = useState<IMusic.IMusicItem[] | null>(
        () => getBannerSongsSync(3),
    );
    const dataVersion = useDiscoverDataVersion();

    useEffect(() => {
        if (dataVersion > 0) {
            const latest = getBannerSongsSync(3);
            if (latest?.length) setSongs(latest);
        }
    }, [dataVersion]);

    useEffect(() => {
        let alive = true;
        const notify = refreshToken > 0;
        ensureBannerSongs(3)
            .then(list => {
                if (alive && list.length) setSongs(list);
            })
            .catch(() => {})
            .finally(() => {
                if (alive && notify) onRefreshDone?.();
            });
        return () => {
            alive = false;
        };
    }, [refreshToken]);

    // 星夜的星星位置（固定伪随机，避免每次渲染跳动）
    const stars = useMemo(
        () => [
            { l: 12, t: 26, s: 3 },
            { l: 26, t: 18, s: 4 },
            { l: 40, t: 44, s: 2 },
            { l: 58, t: 22, s: 3 },
            { l: 68, t: 58, s: 2 },
            { l: 18, t: 70, s: 2 },
            { l: 48, t: 76, s: 3 },
        ],
        [],
    );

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
                colors={scene.sky}
                locations={[0, 0.42, 0.74, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.15, y: 1 }}
                style={styles.banner}>
                {/* 星夜：星星 */}
                {scene.night
                    ? stars.map((star, i) => (
                        <View
                            key={`star-${i}`}
                            style={[
                                styles.star,
                                {
                                    left: `${star.l}%`,
                                    top: rpx(star.t),
                                    width: rpx(star.s),
                                    height: rpx(star.s),
                                    borderRadius: rpx(star.s),
                                },
                            ]}
                        />
                    ))
                    : null}

                {/* 太阳 / 月亮光晕 */}
                <View
                    style={[
                        styles.orbGlow,
                        {
                            top: rpx(scene.orbTop - 14),
                            left: `${scene.orbLeft}%`,
                            width: rpx(scene.orbSize + 28),
                            height: rpx(scene.orbSize + 28),
                            borderRadius: rpx((scene.orbSize + 28) / 2),
                            backgroundColor: scene.glow,
                            marginLeft: -rpx((scene.orbSize + 28) / 2),
                        },
                    ]}
                />
                {/* 太阳 / 月亮本体 */}
                <View
                    style={[
                        styles.orb,
                        {
                            top: rpx(scene.orbTop),
                            left: rpx(scene.orbLeft),
                            width: rpx(scene.orbSize),
                            height: rpx(scene.orbSize),
                            borderRadius: rpx(scene.orbSize / 2),
                            backgroundColor: scene.orb,
                            marginLeft: -rpx(scene.orbSize / 2),
                        },
                    ]}
                />

                {/* 远山剪影（两层，随时间变色） */}
                <View
                    style={[styles.hill, styles.hillBack, { backgroundColor: scene.hillBack }]}
                />
                <View
                    style={[styles.hill, styles.hillFront, { backgroundColor: scene.hillFront }]}
                />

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
                        <Text style={styles.sub}>{scene.subtitle}</Text>
                        <View style={styles.cta}>
                            <Text style={styles.ctaText}>去听听</Text>
                            <Icon
                                name="play"
                                size={rpx(22)}
                                color="#C75F38"
                            />
                        </View>
                    </View>

                    {/* 右侧歌曲推荐小卡：深棕玻璃质感，白字清晰，展示随机榜单前 3 首 */}
                    <View style={styles.songPanel}>
                        <View style={styles.panelHeader}>
                            <View style={styles.panelHeaderDot} />
                            <Text style={styles.panelHeaderText}>热门推荐</Text>
                        </View>
                        {songs === null ? (
                            <Text style={styles.panelLoading}>正在挑选歌曲…</Text>
                        ) : songs.length === 0 ? (
                            <Text style={styles.panelLoading}>暂无推荐</Text>
                        ) : (
                            songs.map((song, index) => (
                                <View
                                    key={`${song.platform}-${song.id}`}
                                    style={[
                                        styles.songRow,
                                        index < songs.length - 1 &&
                                            styles.songRowDivider,
                                    ]}>
                                    <View style={styles.songIndexBadge}>
                                        <Text style={styles.songIndex}>
                                            {index + 1}
                                        </Text>
                                    </View>
                                    <View style={styles.songInfo}>
                                        <Text
                                            numberOfLines={1}
                                            style={styles.songText}>
                                            {song.title}
                                        </Text>
                                        <Text
                                            numberOfLines={1}
                                            style={styles.songArtist}>
                                            {song.artist || "未知歌手"}
                                        </Text>
                                    </View>
                                    <Icon
                                        name="play"
                                        size={rpx(20)}
                                        color="rgba(255,255,255,0.7)"
                                    />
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
        height: rpx(360),
        borderRadius: rpx(32),
        overflow: "hidden",
    },
    orbGlow: {
        position: "absolute",
    },
    orb: {
        position: "absolute",
    },
    star: {
        position: "absolute",
        backgroundColor: "rgba(255,255,255,0.85)",
    },
    hill: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
    },
    hillBack: {
        height: rpx(110),
        borderTopLeftRadius: rpx(160),
        borderTopRightRadius: rpx(220),
        transform: [{ rotate: "-4deg" }],
    },
    hillFront: {
        height: rpx(76),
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
        fontSize: rpx(21),
        fontWeight: "600",
        marginLeft: rpx(6),
        textShadowColor: "rgba(0,0,0,0.3)",
        textShadowOffset: { width: 0, height: rpx(1) },
        textShadowRadius: rpx(3),
    },
    title: {
        color: "#FFFFFF",
        fontSize: rpx(46),
        fontWeight: "800",
        marginTop: rpx(16),
        textShadowColor: "rgba(72,44,28,0.45)",
        textShadowOffset: { width: 0, height: rpx(2) },
        textShadowRadius: rpx(8),
    },
    sub: {
        color: "#FFFFFF",
        fontSize: rpx(23),
        fontWeight: "500",
        marginTop: rpx(8),
        textShadowColor: "rgba(72,44,28,0.55)",
        textShadowOffset: { width: 0, height: rpx(1) },
        textShadowRadius: rpx(4),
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
        width: rpx(288),
        paddingVertical: rpx(20),
        paddingHorizontal: rpx(20),
        borderRadius: rpx(26),
        // 深棕玻璃：与暖阳主题同色系，深色底让白字清晰可读（浅色玻璃上白字会糊）
        backgroundColor: "rgba(59,46,37,0.46)",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,255,255,0.22)",
        justifyContent: "flex-start",
    },
    panelHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: rpx(10),
    },
    panelHeaderDot: {
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        backgroundColor: "#F5A868",
        marginRight: rpx(10),
    },
    panelHeaderText: {
        color: "rgba(255,255,255,0.9)",
        fontSize: rpx(20),
        fontWeight: "600",
        letterSpacing: rpx(1),
    },
    panelLoading: {
        color: "rgba(255,255,255,0.88)",
        fontSize: rpx(22),
        paddingVertical: rpx(28),
        textAlign: "center",
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: rpx(14),
    },
    songRowDivider: {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(255,255,255,0.16)",
    },
    songIndexBadge: {
        width: rpx(40),
        height: rpx(40),
        borderRadius: rpx(12),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(245,168,104,0.24)",
        marginRight: rpx(14),
    },
    songIndex: {
        color: "#F5A868",
        fontSize: rpx(22),
        fontWeight: "800",
    },
    songInfo: {
        flex: 1,
        marginRight: rpx(8),
    },
    songText: {
        color: "#FFFFFF",
        fontSize: rpx(25),
        fontWeight: "700",
    },
    songArtist: {
        color: "rgba(255,255,255,0.68)",
        fontSize: rpx(19),
        marginTop: rpx(3),
    },
});
