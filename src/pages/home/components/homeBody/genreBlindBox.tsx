import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";

import Icon from "@/components/base/icon";
import Text from "@/components/base/appText";
import FastImage from "@/components/base/fastImage";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import TrackPlayer from "@/core/trackPlayer";
import {
    ensureGenreBlindBoxes,
    getGenreBlindBoxesSync,
    IGenreBlindBox,
    pickBlindBox,
} from "@/utils/genreBlindBox";
import { useDiscoverDataVersion } from "@/utils/discoverPrefetch";
import { errorLog } from "@/utils/log";
import rpx from "@/utils/rpx";

interface IProps {
    refreshToken?: number;
    onRefreshDone?: () => void;
}

/** 自动轮换间隔（ms）：5 分钟换一次曲风 */
const AUTO_ROTATE_MS = 5 * 60 * 1000;

/**
 * 曲风盲盒 · 随机心动（暖阳主题）
 *
 * 全音源通用：曲风与曲目来自 genreBlindBox 运行时适配层，
 * 不写死任何音源。冷启动读缓存秒出，后台静默刷新。
 * - 点封面 / 整张卡 / 播放键：一键播放整个盲盒曲目（不换曲风）
 * - 只有「换曲风」按钮可手动切换曲风；否则每 5 分钟自动换一次
 * - 盲盒粒度 = 曲风 × 平台，切换时跨平台随机；一个曲风聚合多个别名歌单（歌更多）
 * - 切到后台暂停轮换，回前台恢复
 * - 无可识别曲风来源时：优雅隐藏整块，不占位、不报错
 */
export default function GenreBlindBoxCard({ refreshToken = 0, onRefreshDone }: IProps) {
    const palette = useConceptPalette();
    const [boxes, setBoxes] = useState<IGenreBlindBox[]>(() => getGenreBlindBoxesSync());
    const [current, setCurrent] = useState<IGenreBlindBox | null>(() =>
        pickBlindBox(getGenreBlindBoxesSync()),
    );
    const dataVersion = useDiscoverDataVersion();
    const onRefreshDoneRef = useRef(onRefreshDone);
    onRefreshDoneRef.current = onRefreshDone;
    const boxesRef = useRef(boxes);
    boxesRef.current = boxes;
    const currentKeyRef = useRef<string | undefined>(undefined);
    currentKeyRef.current = current?.key;

    const reload = useCallback((notify = false) => {
        ensureGenreBlindBoxes()
            .then(list => {
                if (!list.length) return;
                setBoxes(list);
                setCurrent(prev => prev ?? pickBlindBox(list));
            })
            .catch(e => errorLog("曲风盲盒加载失败", e))
            .finally(() => {
                // 即使没有可识别曲风（组件会 return null），也要通知刷新完成，
                // 否则下拉刷新会一直等这个板块。
                if (notify) onRefreshDoneRef.current?.();
            });
    }, []);

    // 冷启动/预热数据落地后更新
    useEffect(() => {
        if (dataVersion > 0) {
            const latest = getGenreBlindBoxesSync();
            if (latest.length) {
                setBoxes(latest);
                setCurrent(prev => prev ?? pickBlindBox(latest));
            }
        }
    }, [dataVersion]);

    // 下拉刷新
    useEffect(() => {
        if (refreshToken > 0) {
            reload(true);
        }
    }, [refreshToken, reload]);

    // 首次挂载后台拉取
    useEffect(() => {
        reload(false);
    }, [reload]);

    /** 换一个曲风盲盒（读 ref，避免闭包持有旧状态） */
    const changeOne = useCallback(() => {
        const next = pickBlindBox(boxesRef.current, currentKeyRef.current);
        if (next) setCurrent(next);
    }, []);

    // 自动轮换：每 5 分钟换一个曲风（跨平台随机）；后台暂停，回前台恢复
    useEffect(() => {
        if (!current || boxes.length < 2) return;
        let timer: ReturnType<typeof setInterval> | null = null;
        const start = () => {
            if (timer) return;
            timer = setInterval(() => {
                if (AppState.currentState === "active") changeOne();
            }, AUTO_ROTATE_MS);
        };
        const stop = () => {
            if (timer) {
                clearInterval(timer);
                timer = null;
            }
        };
        const onAppState = (state: string) => {
            if (state === "active") start();
            else stop();
        };
        start();
        const sub = AppState.addEventListener("change", onAppState);
        return () => {
            stop();
            sub.remove();
        };
    }, [current, boxes.length, changeOne]);

    const playAll = () => {
        if (current?.musicList?.length) {
            // 播第一首，并把整个盲盒曲目设为播放列表（顺序播放）
            TrackPlayer.playWithReplacePlayList(
                current.musicList[0],
                current.musicList,
            );
        }
    };

    const previewSongs = useMemo(
        () => (current?.musicList ?? []).slice(0, 3),
        [current],
    );

    // 没有任何曲风来源（用户音源都不含可识别曲风）：整块不渲染
    if (!current) return null;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel="播放曲风盲盒"
            onPress={playAll}
            style={({ pressed }) => [
                styles.wrapper,
                { opacity: pressed ? 0.92 : 1 },
            ]}>
            <View style={[styles.card, { backgroundColor: palette.surfaceMuted }]}>
                {/* 左：封面（点封面即播放整个盲盒；切曲风只能用「换曲风」按钮） */}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="播放曲风盲盒"
                    onPress={playAll}
                    style={({ pressed }) => [
                        styles.coverWrap,
                        { opacity: pressed ? 0.75 : 1 },
                    ]}>
                    <FastImage
                        style={styles.cover}
                        source={current.cover}
                        placeholderSource={ImgAsset.albumDefault}
                    />
                    <View style={styles.coverLabel}>
                        <Text style={styles.coverLabelText}>{current.genre}</Text>
                    </View>
                </Pressable>

                {/* 右：曲风名 + 曲目 + 文案 + 换曲风/播放键 */}
                <View style={styles.info}>
                    <View style={styles.headRow}>
                        <Text
                            numberOfLines={1}
                            style={[styles.title, { color: palette.text }]}>
                            曲风盲盒 · 随机心动
                        </Text>
                        <View
                            style={[
                                styles.genreTag,
                                { backgroundColor: palette.accentSoft },
                            ]}>
                            <Text
                                style={[styles.genreTagText, { color: palette.accent }]}>
                                {current.genre}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.songs}>
                        {previewSongs.map((song, i) => (
                            <View key={`${song.platform}-${song.id}-${i}`} style={styles.songRow}>
                                <View
                                    style={[
                                        styles.songDot,
                                        { backgroundColor: palette.accent },
                                    ]}
                                />
                                <Text
                                    numberOfLines={1}
                                    style={[styles.songText, { color: palette.text }]}>
                                    {song.title}
                                    <Text style={[styles.songArtist, { color: palette.textTertiary }]}>
                                        {` − ${song.artist ?? "未知歌手"}`}
                                    </Text>
                                </Text>
                            </View>
                        ))}
                    </View>

                    <View style={styles.bottomRow}>
                        <Text
                            numberOfLines={1}
                            style={[styles.desc, { color: palette.textSecondary }]}>
                            {current.desc}
                        </Text>
                        {/* 换一曲风按钮（明确入口，用户可手动随机切换） */}
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="换一曲风"
                            onPress={changeOne}
                            style={({ pressed }) => [
                                styles.changeBtn,
                                {
                                    borderColor: palette.divider,
                                    opacity: pressed ? 0.6 : 1,
                                },
                            ]}>
                            <Icon
                                name="shuffle"
                                size={rpx(26)}
                                color={palette.accent}
                            />
                            <Text style={[styles.changeBtnText, { color: palette.accent }]}>
                                换曲风
                            </Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="播放整个盲盒"
                            onPress={playAll}
                            style={({ pressed }) => [
                                styles.playBtn,
                                { opacity: pressed ? 0.7 : 1 },
                            ]}>
                            <Icon name="play" size={rpx(22)} color={palette.accentDeep} />
                        </Pressable>
                    </View>
                </View>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        paddingHorizontal: rpx(32),
        marginTop: rpx(8),
    },
    card: {
        flexDirection: "row",
        borderRadius: rpx(28),
        padding: rpx(22),
        alignItems: "center",
    },
    coverWrap: {
        width: rpx(190),
        height: rpx(190),
        borderRadius: rpx(20),
        overflow: "hidden",
        position: "relative",
    },
    cover: {
        width: "100%",
        height: "100%",
    },
    coverLabel: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        paddingVertical: rpx(8),
        alignItems: "center",
        backgroundColor: "rgba(59,46,37,0.45)",
    },
    coverLabelText: {
        color: "#FFF7EC",
        fontSize: rpx(20),
        fontWeight: "800",
        letterSpacing: rpx(2),
    },
    info: {
        flex: 1,
        marginLeft: rpx(24),
        alignSelf: "stretch",
        justifyContent: "space-between",
    },
    headRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    title: {
        fontSize: rpx(28),
        fontWeight: "800",
    },
    genreTag: {
        paddingHorizontal: rpx(14),
        paddingVertical: rpx(5),
        borderRadius: rpx(999),
        marginLeft: rpx(8),
    },
    genreTagText: {
        fontSize: rpx(18),
        fontWeight: "700",
    },
    songs: {
        marginTop: rpx(12),
        marginBottom: rpx(8),
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: rpx(8),
    },
    songDot: {
        width: rpx(8),
        height: rpx(8),
        borderRadius: rpx(4),
        marginRight: rpx(12),
    },
    songText: {
        flex: 1,
        fontSize: rpx(21),
        fontWeight: "600",
    },
    songArtist: {
        fontSize: rpx(18),
        fontWeight:400,
    },
    bottomRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    desc: {
        flex: 1,
        fontSize: rpx(18),
        marginRight: rpx(8),
    },
    changeBtn: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(14),
        paddingVertical: rpx(8),
        borderRadius: rpx(999),
        borderWidth: StyleSheet.hairlineWidth,
        marginRight: rpx(8),
    },
    changeBtnText: {
        fontSize: rpx(18),
        fontWeight: "700",
        marginLeft: rpx(4),
    },
    playBtn: {
        width: rpx(58),
        height: rpx(58),
        borderRadius: rpx(29),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(223,123,69,0.16)",
    },
});
