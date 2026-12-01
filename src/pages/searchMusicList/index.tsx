import AppBar from "@/components/base/appBar";
import Input from "@/components/base/input";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import MusicBar from "@/components/musicBar";
import globalStyle from "@/constants/globalStyle";
import { useConceptPalette } from "@/constants/conceptTokens";
import ConceptBackground from "@/components/base/conceptBackground";
import { useI18N } from "@/core/i18n";
import { useParams } from "@/core/router";
import rpx from "@/utils/rpx";
import React, { useDeferredValue, useMemo, useState } from "react";
import { StyleSheet } from "react-native";
import SearchResult from "./searchResult";

function filterMusic(query: string, musicList: IMusic.IMusicItem[]) {
    if (query?.length === 0) {
        return musicList;
    }
    return musicList.filter(_ =>
        `${_.title} ${_.artist} ${_.album} ${_.platform}`
            .toLowerCase()
            .includes(query.toLowerCase()),
    );
}

export default function SearchMusicList() {
    const { musicList, musicSheet } = useParams<"search-music-list">();
    const [query, setQuery] = useState("");

    const palette = useConceptPalette();
    const { t } = useI18N();

    // 用 deferred value 让输入保持流畅，过滤大歌单时不阻塞打字
    const deferredQuery = useDeferredValue(query);
    const result = useMemo(
        () => filterMusic(deferredQuery.trim(), musicList ?? []),
        [deferredQuery, musicList],
    );

    const onChangeSearch = (_: string) => {
        setQuery(_);
    };

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <StatusBar backgroundColor="transparent" />
            <AppBar backgroundColor="transparent" color={palette.text}>
                <Input
                    style={style.searchBar}
                    fontColor={palette.text}
                    placeholder={t("searchMusicList.searchPlaceHolder")}
                    accessible
                    autoFocus
                    accessibilityLabel="搜索框"
                    accessibilityHint={t("searchMusicList.searchLabel.a11y")}
                    value={query}
                    onChangeText={onChangeSearch}
                />
            </AppBar>
            <SearchResult result={result} musicSheet={musicSheet} />
            <MusicBar />
        </VerticalSafeAreaView>
    );
}

const style = StyleSheet.create({
    searchBar: {
        minWidth: rpx(375),
        flex: 1,
        borderRadius: rpx(64),
        height: rpx(64),
        fontSize: rpx(32),
    },
});
