import React, { useMemo, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import Tag from "@/components/base/tag";
import ThemeText from "@/components/base/themeText";
import { fontSizeConst } from "@/constants/uiConst";
import { isSameMediaItem } from "@/utils/mediaUtils";
import IconButton from "@/components/base/iconButton";
import Loading from "@/components/base/loading";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useColors from "@/hooks/useColors";
import TrackPlayer, { useCurrentMusic, usePlayList } from "@/core/trackPlayer";
import { FlashList } from "@shopify/flash-list";
import Icon from "@/components/base/icon.tsx";

const ITEM_HEIGHT = rpx(92);
const ITEM_WIDTH = rpx(750);

interface IPlayListProps {
    item: IMusic.IMusicItem;
    isCurrentMusic: boolean;
    index: number;
}

function _PlayListItem(props: IPlayListProps) {
    const colors = useColors();
    const { item, isCurrentMusic, index } = props;

    return (
        <Pressable
            onPress={() => {
                TrackPlayer.play(item);
            }}
            style={style.musicItem}>
            {/* 序号 / 播放中律动图标 */}
            {isCurrentMusic ? (
                <Icon
                    name="musical-note"
                    color={colors.textHighlight ?? colors.primary}
                    size={fontSizeConst.content}
                    style={style.indexSlot}
                />
            ) : (
                <ThemeText
                    style={[style.indexSlot, style.indexNumber]}
                    fontColor="textSecondary"
                    fontSize="description">
                    {String(index + 1).padStart(2, "0")}
                </ThemeText>
            )}
            <View style={style.songInfo}>
                <ThemeText
                    style={[
                        style.musicItemTitle,
                        {
                            color: isCurrentMusic
                                ? colors.textHighlight ?? colors.primary
                                : colors.text,
                        },
                    ]}
                    ellipsizeMode="tail"
                    numberOfLines={1}>
                    {item.title}
                </ThemeText>
                <ThemeText
                    style={style.artist}
                    fontColor="textSecondary"
                    fontSize="description"
                    ellipsizeMode="tail"
                    numberOfLines={1}>
                    {item.artist ?? "未知歌手"}
                </ThemeText>
            </View>
            <Tag tagName={item.platform} />
            <IconButton
                style={{ marginLeft: rpx(14) }}
                name="x-mark"
                sizeType="small"
                onPress={() => {
                    TrackPlayer.remove(item);
                }}
            />
        </Pressable>
    );
}

const PlayListItem = React.memo(
    _PlayListItem,
    (prev, next) =>
        !!isSameMediaItem(prev.item, next.item) &&
        prev.isCurrentMusic === next.isCurrentMusic,
);

interface IBodyProps {
    loading?: boolean;
}
export default function Body(props: IBodyProps) {
    const { loading } = props;
    const playList = usePlayList();
    const currentMusicItem = useCurrentMusic();
    const listRef = useRef<FlashList<IMusic.IMusicItem> | null>();
    const safeAreaInsets = useSafeAreaInsets();

    const initIndex = useMemo(() => {
        const id = playList.findIndex(_ =>
            isSameMediaItem(currentMusicItem, _),
        );

        if (id !== -1) {
            return id;
        }
        return undefined;
    }, []);

    const renderItem = ({ item, index }: { item: IMusic.IMusicItem; index: number }) => {
        return (
            <PlayListItem
                item={item}
                index={index}
                isCurrentMusic={!!isSameMediaItem(item, currentMusicItem)}
            />
        );
    };

    return loading ? (
        <Loading />
    ) : (
        <View
            style={[
                style.playList,
                {
                    paddingBottom: safeAreaInsets.bottom,
                },
            ]}>
            <FlashList
                ref={_ => {
                    listRef.current = _;
                }}
                extraData={{ currentMusicItem }}
                estimatedItemSize={ITEM_HEIGHT}
                data={playList}
                initialScrollIndex={initIndex}
                renderItem={renderItem}
            />
        </View>
    );
}

const style = StyleSheet.create({
    playList: {
        width: rpx(750),
        flex: 1,
    },
    indexSlot: {
        width: rpx(52),
        textAlign: "center",
    },
    indexNumber: {
        fontVariant: ["tabular-nums"],
    },
    songInfo: {
        flex: 1,
        marginRight: rpx(12),
        justifyContent: "center",
    },
    musicItem: {
        width: ITEM_WIDTH,
        height: ITEM_HEIGHT,
        paddingHorizontal: rpx(24),
        flexDirection: "row",
        alignItems: "center",
    },
    // 关键：songInfo 是 column 布局，标题不能设 flex:1（会撑满整行高度、把歌手挤远）。
    // 用固定 lineHeight 让"歌名 + 歌手"两行紧凑排列，行间关系稳定可控。
    musicItemTitle: {
        lineHeight: rpx(38),
    },
    artist: {
        marginTop: rpx(2),
        lineHeight: rpx(30),
    },
});
