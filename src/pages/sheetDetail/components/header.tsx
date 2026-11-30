import React from "react";

import CommonHeader from "@/components/musicSheetPage/components/header";
import { useSheetItem } from "@/core/musicSheet";
import { useParams } from "@/core/router";

interface IProps {
    /** 双栏布局时由左栏传入 column */
    variant?: "row" | "column";
}

/**
 * 本地歌单详情头部
 *
 * 直接复用通用歌单页的头部组件，避免两套视觉各自漂移。
 * 本地歌单不提供「收藏」按钮（它本来就在本地），因此 canStar 不传。
 */
export default function Header(props: IProps) {
    const { variant } = props;
    const { id = "favorite" } = useParams<"local-sheet-detail">();
    const sheet = useSheetItem(id);

    return (
        <CommonHeader
            variant={variant}
            musicSheet={sheet as IMusic.IMusicSheetItem | null}
            musicList={sheet?.musicList ?? null}
        />
    );
}
