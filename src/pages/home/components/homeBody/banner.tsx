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

                    {/* 右侧「今日惊喜」：随机抽取的歌，悬浮胶囊直接飘在天空上，
                        不套卡片、不加边框、不用序号（它不是排行榜） */}
                    <View style={styles.songPanel}>
                        <View style={styles.panelTag}>
                            <Icon
                                name="fire"
                                size={rpx(19)}
                                color="#C75F38"
                            />
                            <Text style={styles.panelTagText}>今日惊喜</Text>
                        </View>
                        {songs === null ? (
                            <View style={styles.pill}>
                                <Text style={styles.pillLoading}>
                                    正在挑选好歌…
                                </Text>
                            </View>
                        ) : songs.length === 0 ? (
                            <View style={styles.pill}>
                                <Text style={styles.pillLoading}>
                                    暂时没有歌曲
                                </Text>
                            </View>
                        ) : (
                            songs.map(song => (
                                <View
                                    key={`${song.platform}-${song.id}`}
                                    style={styles.pill}>
                                    <View style={styles.pillIcon}>
                                        <Icon
                                            name="musical-note"
                                            size={rpx(21)}
                                            color="#C75F38"
                                        />
                                    </View>
                                    <View style={styles.pillInfo}>
                                        <Text
                                            numberOfLines={1}
                                            style={styles.pillTitle}>
                                            {song.title}
                                        </Text>
                                        <Text
                                            numberOfLines={1}
                                            style={styles.pillArtist}>
                                            {song.artist || "未知歌手"}
                                        </Text>
                                    </View>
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
    // 右侧容器：无背景、无边框，仅作纵向排布，让胶囊直接悬浮在天空上
    songPanel: {
        width: rpx(286),
        justifyContent: "center",
        gap: rpx(10),
    },
    // 「今日惊喜」小标签：半透明白底胶囊 + 柔和悬浮阴影，无边框
    panelTag: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        paddingHorizontal: rpx(16),
        paddingVertical: rpx(7),
        borderRadius: rpx(22),
        backgroundColor: "rgba(255,255,255,0.82)",
        shadowColor: "rgba(90,58,46,0.20)",
        shadowOffset: { width: 0, height: rpx(3) },
        shadowOpacity: 1,
        shadowRadius: rpx(6),
        elevation: 3,
    },
    panelTagText: {
        color: "#8A4B2E",
        fontSize: rpx(19),
        fontWeight: "700",
        marginLeft: rpx(7),
    },
    // 每首歌一个独立胶囊：全圆角、浅色磨砂底、悬浮阴影；深棕字保证任何时段都清晰
    pill: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(15),
        paddingVertical: rpx(11),
        borderRadius: rpx(999),
        backgroundColor: "rgba(255,255,255,0.78)",
        shadowColor: "rgba(74,46,32,0.22)",
        shadowOffset: { width: 0, height: rpx(4) },
        shadowOpacity: 1,
        shadowRadius: rpx(8),
        elevation: 4,
    },
    pillIcon: {
        width: rpx(42),
        height: rpx(42),
        borderRadius: rpx(21),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(199,95,56,0.12)",
        marginRight: rpx(12),
    },
    pillInfo: {
        flex: 1,
        marginRight: rpx(4),
    },
    pillTitle: {
        color: "#4A2E20",
        fontSize: rpx(23),
        fontWeight: "700",
    },
    pillArtist: {
        color: "rgba(74,46,32,0.6)",
        fontSize: rpx(18),
        marginTop: rpx(2),
    },
    pillLoading: {
        color: "#8A6A55",
        fontSize: rpx(20),
        paddingVertical: rpx(6),
    },
});
