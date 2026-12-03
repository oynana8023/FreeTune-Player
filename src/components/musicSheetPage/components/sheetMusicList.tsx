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
import { useIsWideLayout } from "@/hooks/useOrientation";
import { MAX_CONTENT_WIDTH } from "@/constants/uiTokens";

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
 * 布局（按用户要求统一为「上方信息头 + 下方歌曲列表」）：
 * - 头部：封面在左、歌单描述等内容在右（横向排列）
 * - 歌曲列表：在头部下方全宽展示
 * - 竖屏与宽屏统一该结构，宽屏下信息头限宽居中，避免封面溢出/内容被拉伸重叠。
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
    const isWide = useIsWideLayout();
    // 宽屏下信息头限宽居中，封面/描述不无限拉伸
    const headerMaxWidth = isWide ? MAX_CONTENT_WIDTH : undefined;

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

    return (
        <View style={globalStyle.fwflex1}>
            <HorizontalSafeAreaView style={globalStyle.fwflex1}>
                <MusicList
                    showIndex
                    Header={
                        <View
                            style={[
                                styles.headerWrap,
                                headerMaxWidth
                                    ? { maxWidth: headerMaxWidth, alignSelf: "center" }
                                    : null,
                            ]}>
                            <Header
                                variant="row"
                                canStar={canStar}
                                musicSheet={sheetInfo}
                                musicList={musicList}
                            />
                        </View>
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
    headerWrap: {
        width: "100%",
    },
});
