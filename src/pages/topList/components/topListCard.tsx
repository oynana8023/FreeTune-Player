import React, { useEffect, useState } from "react";
import rpx from "@/utils/rpx";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import ImageBtn from "@/components/base/imageBtn";
import PluginManager from "@/core/pluginManager";
import {
    getCachedTopListCover,
    resolveTopListCover,
} from "@/utils/topListCover";

interface ITopListCardProps {
    pluginHash: string;
    item: IMusic.IMusicSheetItemBase;
}

/**
 * 榜单卡片：与「推荐歌单」同款网格样式。
 * 封面优先榜单自身 logo；无图/默认图时取榜单第一首歌封面（含缓存，秒出）。
 */
export default function TopListCard(props: ITopListCardProps) {
    const { pluginHash, item } = props;
    const navigate = useNavigate();
    const [cover, setCover] = useState<string | undefined>(
        () => getCachedTopListCover(item) ?? item.coverImg ?? item.artwork,
    );

    useEffect(() => {
        let alive = true;
        // 先用自身封面/缓存秒出
        const own = item.coverImg ?? item.artwork;
        setCover(getCachedTopListCover(item) ?? own);
        const plugin = PluginManager.getByHash(pluginHash);
        if (plugin) {
            resolveTopListCover(plugin, item)
                .then(c => {
                    if (alive && c) setCover(c);
                })
                .catch(() => {});
        }
        return () => {
            alive = false;
        };
    }, [pluginHash, item]);

    return (
        <ImageBtn
            fluid
            style={{ marginBottom: rpx(16) }}
            uri={cover}
            title={item.title}
            onPress={() =>
                navigate(ROUTE_PATH.TOP_LIST_DETAIL, {
                    pluginHash,
                    topList: item,
                })
            }
        />
    );
}
