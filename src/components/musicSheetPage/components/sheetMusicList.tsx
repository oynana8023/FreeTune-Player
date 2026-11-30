import React from "react";
import { StyleSheet, View } from "react-native";

import Loading from "@/components/base/loading";
import Header from "./header";
import MusicList from "@/components/musicList";
import Config from "@/core/appConfig";
import globalStyle from "@/constants/globalStyle";
import HorizontalSafeAreaView from "@/components/base/horizontalSafeAreaView.tsx";
import TrackPlayer from "@/core/trackPlayer";
import { RequestStateCode } from "@/constants/commonConst";
import { useConceptPalette } from "@/constants/conceptTokens";
import { useIsWideLayout } from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";

interface IMusicListProps {
    sheetInfo: IMusic.IMusicSheetItem | null;
    musicList?: IMusic.IMusicItem[] | null;
    // 是否可收藏
    canStar?: boolean;
    // 状态
    state: RequestStateCode;
    onRetry?: () => void;
    onLoadMore?: () => void;
    /** 正在播放的歌曲，列表中会高亮并自动滚动定位 */
    highlightMusicItem?: IMusic.IMusicItem | null;
}

/**
 * 歌单详情主体
 *
 * 响应式：
 * - 手机竖屏：头部跟随列表滚动（沿用上游行为，省一次滚动追逐）
 * - 折叠内屏 / 平板：左栏固定头部信息，右栏独立滚动的歌曲列表，
 *   避免宽屏下一行歌名被拉得过长、视线来回跳
 */
export default function SheetMusicList(props: IMusicListProps) {
    const {
        sheetInfo,
        musicList,
        canStar,
        state,
        onRetry,
        onLoadMore,
        highlightMusicItem,
    } = props;
    const palette = useConceptPalette();
    const isWide = useIsWideLayout();

    const handleItemPress = (
        musicItem: IMusic.IMusicItem,
        currentMusicList?: IMusic.IMusicItem[],
    ) => {
        if (Config.getConfig("basic.clickMusicInAlbum") === "playMusic") {
            TrackPlayer.play(musicItem);
        } else {
            TrackPlayer.playWithReplacePlayList(
                musicItem,
                currentMusicList ?? [musicItem],
            );
        }
    };

    if (!musicList) {
        return (
            <View style={globalStyle.fwflex1}>
                <Loading />
            </View>
        );
    }

    if (isWide) {
        return (
            <View style={[styles.dualPane, globalStyle.fwflex1]}>
                <View style={styles.leftPane}>
                    <Header
                        variant="column"
                        canStar={canStar}
                        musicSheet={sheetInfo}
                        musicList={musicList}
                    />
                </View>
                <View
                    style={[
                        styles.divider,
                        { backgroundColor: palette.divider },
                    ]}
                />
                <View style={styles.rightPane}>
                    <MusicList
                        showIndex
                        onLoadMore={onLoadMore}
                        onRetry={onRetry}
                        state={state}
                        musicList={musicList}
                        highlightMusicItem={highlightMusicItem}
                        onItemPress={handleItemPress}
                    />
                </View>
            </View>
        );
    }

    return (
        <View style={globalStyle.fwflex1}>
            <HorizontalSafeAreaView style={globalStyle.fwflex1}>
                <MusicList
                    showIndex
                    Header={
                        <Header
                            canStar={canStar}
                            musicSheet={sheetInfo}
                            musicList={musicList}
                        />
                    }
                    onLoadMore={onLoadMore}
                    onRetry={onRetry}
                    state={state}
                    musicList={musicList}
                    highlightMusicItem={highlightMusicItem}
                    onItemPress={handleItemPress}
                />
            </HorizontalSafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    dualPane: {
        flexDirection: "row",
    },
    leftPane: {
        width: "40%",
        paddingTop: rpx(8),
    },
    rightPane: {
        flex: 1,
    },
    divider: {
        width: StyleSheet.hairlineWidth,
        marginVertical: rpx(24),
    },
});
