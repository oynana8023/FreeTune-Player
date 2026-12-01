import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import FastImage from "@/components/base/fastImage";
import PlayAllBar from "@/components/base/playAllBar";
import { ImgAsset } from "@/constants/assetsConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import rpx from "@/utils/rpx";
import Text from "@/components/base/appText";

interface IHeaderProps {
    musicSheet: IMusic.IMusicSheetItem | null;
    musicList: IMusic.IMusicItem[] | null;
    canStar?: boolean;
    /**
     * row：手机竖屏，封面在左、信息在右（沿用上游排布，只换视觉）
     * column：折叠内屏 / 平板双栏的左侧栏，封面在上、信息在下
     */
    variant?: "row" | "column";
}

/**
 * 歌单 / 专辑 / 排行榜详情头部（概念版）
 *
 * 上游是「小封面 + 两行文字 + 描述」平铺在卡片色块里，
 * 这里换成大圆角封面 + 柔和阴影 + 主副标题层级，与播放页、首页同一套语言。
 */
export default function Header(props: IHeaderProps) {
    const { musicSheet, musicList, canStar, variant = "row" } = props;
    const palette = useConceptPalette();
    const [expanded, setExpanded] = useState(false);

    const isColumn = variant === "column";
    const coverSize = isColumn ? rpx(340) : rpx(216);
    const count = musicSheet?.worksNum ?? musicList?.length ?? 0;
    const description = musicSheet?.description;

    return (
        <View style={styles.wrapper}>
            <View style={[styles.topRow, isColumn ? styles.topRowColumn : null]}>
                <View
                    style={[
                        styles.coverWrapper,
                        {
                            width: coverSize,
                            height: coverSize,
                            shadowColor: palette.shadow,
                        },
                    ]}>
                    <FastImage
                        style={styles.cover}
                        source={musicSheet?.artwork ?? musicSheet?.coverImg}
                        placeholderSource={ImgAsset.albumDefault}
                    />
                </View>

                <View style={[styles.details, isColumn ? styles.detailsColumn : null]}>
                    <Text
                        numberOfLines={2}
                        accessibilityRole="header"
                        style={[styles.title, { color: palette.text }]}>
                        {musicSheet?.title ?? "歌单"}
                    </Text>
                    <View style={styles.metaRow}>
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.meta,
                                { color: palette.textSecondary },
                            ]}>
                            {count ? `共 ${count} 首` : "暂无歌曲"}
                        </Text>
                        {musicSheet?.artist ? (
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.meta,
                                    styles.metaGap,
                                    { color: palette.textTertiary },
                                ]}>
                                {musicSheet.artist}
                            </Text>
                        ) : null}
                    </View>

                    {description ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={expanded ? "收起简介" : "展开简介"}
                            onPress={() => setExpanded(prev => !prev)}
                            style={styles.descWrapper}>
                            <Text
                                numberOfLines={expanded ? undefined : 3}
                                style={[
                                    styles.desc,
                                    { color: palette.textSecondary },
                                ]}>
                                {description}
                            </Text>
                            <Text
                                style={[
                                    styles.descToggle,
                                    { color: palette.accent },
                                ]}>
                                {expanded ? "收起" : "展开"}
                            </Text>
                        </Pressable>
                    ) : null}
                </View>
            </View>

            <PlayAllBar
                canStar={canStar}
                musicList={musicList}
                musicSheet={musicSheet}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: "100%",
        paddingBottom: rpx(8),
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(32),
        paddingTop: rpx(16),
        paddingBottom: rpx(20),
    },
    topRowColumn: {
        flexDirection: "column",
        alignItems: "flex-start",
        paddingBottom: rpx(12),
    },
    coverWrapper: {
        borderRadius: rpx(28),
        overflow: "hidden",
        shadowOffset: { width: 0, height: rpx(10) },
        shadowOpacity: 0.22,
        shadowRadius: rpx(24),
        elevation: 8,
    },
    cover: {
        width: "100%",
        height: "100%",
    },
    details: {
        flex: 1,
        marginLeft: rpx(28),
    },
    detailsColumn: {
        marginLeft: 0,
        marginTop: rpx(24),
    },
    title: {
        fontSize: rpx(38),
        fontWeight: "700",
        lineHeight: rpx(50),
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(10),
    },
    meta: {
        fontSize: rpx(24),
    },
    metaGap: {
        marginLeft: rpx(16),
        flexShrink: 1,
    },
    descWrapper: {
        marginTop: rpx(14),
    },
    desc: {
        fontSize: rpx(24),
        lineHeight: rpx(36),
    },
    descToggle: {
        fontSize: rpx(24),
        marginTop: rpx(6),
        fontWeight: "500",
    },
});
