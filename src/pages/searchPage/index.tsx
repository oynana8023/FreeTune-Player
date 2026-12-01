import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import NavBar from "./components/navBar";
import { getDefaultStore, useAtom, useSetAtom } from "jotai";
import { useParams } from "@/core/router";
import useSearch from "./hooks/useSearch";
import { addHistory } from "./common/historySearch";
import {
    PageStatus,
    initSearchResults,
    pageStatusAtom,
    queryAtom,
    searchResultsAtom,
} from "./store/atoms";
import HistoryPanel from "./components/historyPanel";
import ResultPanel from "./components/resultPanel";
import MusicBar from "@/components/musicBar";
import Loading from "@/components/base/loading";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import ConceptBackground from "@/components/base/conceptBackground";
import NoPlugin from "../../components/base/noPlugin";
import { useI18N } from "@/core/i18n";

export default function () {
    const [pageStatus, setPageStatus] = useAtom(pageStatusAtom);
    const setQuery = useSetAtom(queryAtom);
    const setSearchResultsState = useSetAtom(searchResultsAtom);
    const { t } = useI18N();
    const search = useSearch();
    const params = useParams<"search-page">();
    // 外部带关键词跳转（如从播放页点歌手/专辑）
    const keyword = params?.keyword?.trim();

    useEffect(() => {
        setSearchResultsState(initSearchResults);
        // 自动填入关键词并发起搜索，无需用户再手动点搜索按钮
        if (keyword) {
            setQuery(keyword);
            setPageStatus(PageStatus.SEARCHING);
            (async () => {
                await search(keyword, 1);
                // search 内部插件为异步遍历，这里兜底确保进入结果页；
                // 若判定为无插件则不覆盖 NO_PLUGIN 状态
                const currentStatus = getDefaultStore().get(pageStatusAtom);
                if (
                    currentStatus === PageStatus.EDITING ||
                    currentStatus === PageStatus.SEARCHING
                ) {
                    setPageStatus(PageStatus.RESULT);
                }
                await addHistory(keyword);
            })();
        }
        return () => {
            setPageStatus(PageStatus.EDITING);
            setQuery("");
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <SafeAreaView edges={["bottom", "top"]} style={style.wrapper}>
            <ConceptBackground ratio={0.3} />
            <StatusBar />
            <NavBar autoFocus={!keyword} />
            <SafeAreaView edges={["left", "right"]} style={style.wrapper}>
                <View style={style.flex1}>
                    {pageStatus === PageStatus.EDITING && <HistoryPanel />}
                    {pageStatus === PageStatus.SEARCHING && <Loading />}
                    {pageStatus === PageStatus.RESULT && <ResultPanel />}
                    {pageStatus === PageStatus.NO_PLUGIN && (
                        <NoPlugin notSupportType={t("common.search")} />
                    )}
                </View>
            </SafeAreaView>
            <MusicBar />
        </SafeAreaView>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        flex: 1,
    },
    flex1: {
        flex: 1,
    },
});
