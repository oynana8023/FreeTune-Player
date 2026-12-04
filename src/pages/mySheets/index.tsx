import React from "react";
import { StyleSheet, View } from "react-native";
import { FlashList } from "@shopify/flash-list";

import AppBar from "@/components/base/appBar";
import ConceptBackground from "@/components/base/conceptBackground";
import Empty from "@/components/base/empty";
import ListItem from "@/components/base/listItem";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import MusicBar from "@/components/musicBar";
import { showPanel } from "@/components/panels/usePanel";
import { ImgAsset } from "@/constants/assetsConst";
import globalStyle from "@/constants/globalStyle";
import MusicSheet, { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";

/**
 * 我的歌单（独立二级页面）
 *
 * 与竖屏「我的」页的「我的歌单」页签同源：本地歌单 useSheetsBase()，
 * 过滤掉默认「我喜欢」。点击进本地歌单详情 LOCAL_SHEET_DETAIL。
 * 横屏桌面侧栏以独立导航入口进入本页，右侧形成一整块独立页面。
 */
export default function MySheets() {
    const navigate = useNavigate();
    const sheets = useSheetsBase();
    const mySheets = sheets.filter(
        it => it.id !== MusicSheet.defaultSheet.id,
    );

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <StatusBar />
            <AppBar
                withStatusBar
                actions={[
                    {
                        icon: "plus",
                        onPress: () => showPanel("CreateMusicSheet"),
                    },
                    {
                        icon: "inbox-arrow-down",
                        onPress: () => showPanel("ImportMusicSheet"),
                    },
                ]}>
                我的歌单
            </AppBar>
            <FlashList
                data={mySheets}
                extraData={mySheets}
                estimatedItemSize={ListItem.Size.big}
                ListEmptyComponent={
                    <Empty content="还没有歌单，点右上角「+」新建或导入" />
                }
                renderItem={({ item: sheet }) => (
                    <ListItem
                        heightType="big"
                        withHorizontalPadding
                        onPress={() => {
                            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                id: sheet.id,
                            });
                        }}>
                        <ListItem.ListItemImage
                            uri={sheet.coverImg ?? sheet.artwork}
                            fallbackImg={ImgAsset.albumDefault}
                        />
                        <ListItem.Content
                            title={sheet.title ?? "未命名歌单"}
                            description={`${sheet.worksNum ?? 0} 首`}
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
