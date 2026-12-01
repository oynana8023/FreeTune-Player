import React, { useCallback, useEffect, useState } from "react";
import useGetTopList from "../hooks/useGetTopList";
import { useAtomValue } from "jotai";
import { pluginsTopListAtom } from "../store/atoms";
import BoardPanel from "./boardPanel";

interface IBoardPanelProps {
    hash: string;
}
export default function BoardPanelWrapper(props: IBoardPanelProps) {
    const { hash } = props ?? {};
    const topLists = useAtomValue(pluginsTopListAtom);
    const getTopList = useGetTopList();
    const topListData = topLists[hash];
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        getTopList(hash);
    }, []);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await getTopList(hash, true);
        } finally {
            setRefreshing(false);
        }
    }, [getTopList, hash]);

    return (
        <BoardPanel
            topListData={topListData}
            hash={hash}
            refreshing={refreshing}
            onRefresh={onRefresh}
        />
    );
}
