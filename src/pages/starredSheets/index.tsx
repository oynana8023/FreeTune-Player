import React from "react";
import { StyleSheet, View } from "react-native";
import { FlashList } from "@shopify/flash-list";

import AppBar from "@/components/base/appBar";
import ConceptBackground from "@/components/base/conceptBackground";
import Empty from "@/components/base/empty";
import ListItem from "@/components/base/listItem";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import { ImgAsset } from "@/constants/assetsConst";
import globalStyle from "@/constants/globalStyle";
import { useStarredSheets } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import MusicBar from "@/components/musicBar";

/**
 * 收藏歌单列表
 *
 * 收藏的歌单来自插件源，数据存在 starredMusicSheetsAtom 里，
 * 与本地歌单（useSheetsBase）不是同一份数据，必须走插件歌单详情页。
 */
export default function StarredSheets() {
    const navigate = useNavigate();
    const starredSheets = useStarredSheets();

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <StatusBar />
            <AppBar withStatusBar>收藏歌单</AppBar>
            <FlashList
                data={starredSheets}
                extraData={starredSheets}
                estimatedItemSize={ListItem.Size.big}
                ListEmptyComponent={<Empty content="还没有收藏歌单，在插件歌单页点收藏" />}
                renderItem={({ item: sheet }) => (
                    <ListItem
                        heightType="big"
                        withHorizontalPadding
                        onPress={() => {
                            navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, {
                                sheetInfo: sheet,
                            });
                        }}>
                        <ListItem.ListItemImage
                            uri={sheet.coverImg ?? sheet.artwork}
                            fallbackImg={ImgAsset.albumDefault}
                        />
                        <ListItem.Content
                            title={sheet.title ?? "未命名歌单"}
                            description={sheet.artist ?? ""}
                        />
                    </ListItem>
                )}
                contentContainerStyle={styles.listContent}
            />
            <View style={styles.bar}>
                <MusicBar />
            </View>
        </VerticalSafeAreaView>
    );
}

const styles = StyleSheet.create({
    listContent: {
        paddingBottom: 16,
    },
    bar: {
        width: "100%",
    },
});
