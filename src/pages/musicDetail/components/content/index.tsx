import React, { useState } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import AlbumCover from "./albumCover";
import Lyric from "./lyric";
import { useDualPane } from "@/hooks/useOrientation";
import Config from "@/core/appConfig";
import { ROUTE_PATH } from "@/core/router";
import globalStyle from "@/constants/globalStyle";

export default function Content() {
    const [tab, selectTab] = useState<"album" | "lyric">(
        Config.getConfig("basic.musicDetailDefault") || "album",
    );
    const navigation = useNavigation<any>();
    /*
     * 双栏模式（横屏/折叠内屏/平板）下，右栏固定展示歌词，
     * 左栏固定展示封面，无需跳页；单栏竖屏下点唱片跳独立歌词页。
     */
    const dualPane = useDualPane();
    const showAlbumCover = tab === "album" || dualPane;

    // 单栏：点唱片 → 独立歌词页；切回来后仍在播放页（不破坏原 toggle 能力）。
    const onDiscPress = () => {
        if (dualPane) {
            return;
        }
        if (tab === "album") {
            navigation.navigate(ROUTE_PATH.LYRIC_DETAIL);
        } else {
            selectTab("album");
        }
    };

    return (
        <View style={globalStyle.fwflex1}>
            {showAlbumCover ? (
                <AlbumCover onDiscPress={onDiscPress} />
            ) : (
                <Lyric onTurnPageClick={onDiscPress} />
            )}
        </View>
    );
}
