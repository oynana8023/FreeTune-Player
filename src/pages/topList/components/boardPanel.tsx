import React, { memo } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import { IPluginTopListResult } from "../store/atoms";
import { RequestStateCode } from "@/constants/commonConst";
import Loading from "@/components/base/loading";
import ThemeText from "@/components/base/themeText";
import ListEmpty from "@/components/base/listEmpty";
import { useBreakpoint } from "@/hooks/useOrientation";
import { useConceptPalette } from "@/constants/conceptTokens";
import TopListCard from "./topListCard";

interface IBoardPanelProps {
    hash: string;
    topListData: IPluginTopListResult;
    refreshing?: boolean;
    onRefresh?: () => void;
}

function BoardPanel(props: IBoardPanelProps) {
    const { hash, topListData, refreshing, onRefresh } = props ?? {};
    const breakpoint = useBreakpoint();
    const palette = useConceptPalette();
    const numColumns =
        breakpoint === "expanded" ? 5 : breakpoint === "medium" ? 4 : 3;

    if (topListData?.state !== RequestStateCode.FINISHED) {
        return <Loading />;
    }

    const sections = topListData?.data ?? [];
    const hasData = sections.some(group => group?.data?.length);

    return (
        <ScrollView
            style={style.scroll}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={!!refreshing}
                    onRefresh={onRefresh}
                    colors={[palette.accent]}
                    tintColor={palette.accent}
                    title="正在刷新榜单…"
                    titleColor={palette.textSecondary}
                />
            }>
            {!hasData ? <ListEmpty state={topListData?.state} /> : null}
            {sections.map((group, gi) =>
                group?.data?.length ? (
                    <View key={`section-${gi}`} style={style.section}>
                        {group.title ? (
                            <ThemeText
                                fontWeight="bold"
                                fontSize="title"
                                style={{ color: palette.text }}>
                                {group.title}
                            </ThemeText>
                        ) : null}
                        <View style={style.grid}>
                            {group.data.map((item, ii) => (
                                <View
                                    key={`${item.platform}-${item.id}-${ii}`}
                                    style={[
                                        style.gridItem,
                                        { width: `${100 / numColumns}%` },
                                    ]}>
                                    <TopListCard pluginHash={hash} item={item} />
                                </View>
                            ))}
                        </View>
                    </View>
                ) : null,
            )}
        </ScrollView>
    );
}

export default memo(
    BoardPanel,
    (prev, curr) =>
        prev.topListData === curr.topListData &&
        prev.refreshing === curr.refreshing,
);

const style = StyleSheet.create({
    scroll: {
        flex: 1,
    },
    section: {
        marginTop: rpx(28),
        marginBottom: rpx(12),
        marginHorizontal: rpx(24),
    },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: rpx(20),
    },
    gridItem: {
        alignItems: "center",
        justifyContent: "flex-start",
        marginBottom: rpx(8),
    },
});
