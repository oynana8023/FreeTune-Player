import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { showPanel } from "@/components/panels/usePanel";
import { useConceptPalette } from "@/constants/conceptTokens";
import { localPluginPlatform } from "@/constants/commonConst";
import { useMusicHistory } from "@/core/musicHistory";
import { useSheetsBase } from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import TrackPlayer from "@/core/trackPlayer";
import { useBreakpoint } from "@/hooks/useOrientation";
import rpx from "@/utils/rpx";

import { ActionCard, CardRail, MusicCard, SheetCard } from "./cardRail";
import Banner from "./banner";
import QuickEntries from "./quickEntries";
import SectionHeader from "./sectionHeader";
import Sheets from "./sheets";

/**
 * 首页主体（概念版版式）
 *
 * 结构：圆形快捷入口 → 继续收听（横滑）→ 我的歌单（横滑）→ 完整歌单列表
 *
 * 与上游的差别：上游是「四个方块 + 竖向长列表」，全部内容纵向堆叠；
 * 概念版大量使用横向卡片流。这里保留上游全部功能入口，只重排版式。
 *
 * 数据全部来自本地（播放历史 / 本地歌单），不依赖已安装插件，
 * 因此首次启动、没装任何音乐源时首页也不会是空白。
 */
export default function HomeBody() {
    const palette = useConceptPalette();
    const navigate = useNavigate();
    const breakpoint = useBreakpoint();
    const isWide = breakpoint !== "compact";

    const history = useMusicHistory();
    const sheets = useSheetsBase();

    // 最近播放最多展示 10 张卡，避免首页过长
    const recentList = history.slice(0, 10);
    // 我的歌单：过滤掉插件来源的歌单（那些在「收藏歌单」里）
    const mySheets = sheets.filter(sheet => !sheet.platform).slice(0, 10);
    const starredCount = sheets.filter(
        sheet => sheet.platform && sheet.platform !== localPluginPlatform,
    ).length;

    const openSheet = (sheet: IMusic.IMusicItemBase) => {
        const isLocalSheet = !(
            sheet.platform && sheet.platform !== localPluginPlatform
        );

        if (isLocalSheet) {
            navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, { id: sheet.id });
        } else {
            navigate(ROUTE_PATH.PLUGIN_SHEET_DETAIL, { sheetInfo: sheet });
        }
    };

    return (
        <ScrollView
            style={styles.flex1}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            <View style={[styles.inner, isWide ? styles.innerWide : null]}>
                <Banner />
                <QuickEntries />

                <View style={styles.section}>
                    <View style={styles.padded}>
                        <SectionHeader
                            title="继续收听"
                            subtitle={
                                recentList.length
                                    ? `${history.length} 首`
                                    : undefined
                            }
                            actionText={recentList.length ? "全部" : undefined}
                            onAction={() => navigate(ROUTE_PATH.HISTORY)}
                        />
                    </View>
                    {recentList.length ? (
                        <CardRail>
                            {recentList.map((musicItem, index) => (
                                <MusicCard
                                    key={`${musicItem.platform}-${musicItem.id}-${index}`}
                                    musicItem={musicItem}
                                    onPress={() => {
                                        TrackPlayer.playWithReplacePlayList(
                                            musicItem,
                                            history,
                                        );
                                    }}
                                />
                            ))}
                        </CardRail>
                    ) : (
                        <View style={styles.padded}>
                            <EmptyHint
                                text="还没有播放记录，听几首歌这里就会出现"
                                color={palette.textTertiary}
                            />
                        </View>
                    )}
                </View>

                <View style={styles.section}>
                    <View style={styles.padded}>
                        <SectionHeader
                            title="我的歌单"
                            subtitle={`${mySheets.length} 个`}
                        />
                    </View>
                    <CardRail>
                        {mySheets.map(sheet => (
                            <SheetCard
                                key={sheet.id}
                                title={sheet.title ?? "未命名歌单"}
                                cover={sheet.coverImg ?? sheet.artwork}
                                countText={
                                    sheet.platform
                                        ? undefined
                                        : `${sheet.worksNum ?? 0} 首`
                                }
                                onPress={() => openSheet(sheet)}
                            />
                        ))}
                        <ActionCard
                            icon="plus"
                            title="新建歌单"
                            onPress={() => showPanel("CreateMusicSheet")}
                        />
                        <ActionCard
                            icon="inbox-arrow-down"
                            title="导入歌单"
                            subtitle={
                                starredCount
                                    ? `已收藏 ${starredCount} 个`
                                    : undefined
                            }
                            onPress={() => showPanel("ImportMusicSheet")}
                        />
                    </CardRail>
                </View>

                {/* 完整列表：保留上游的「我的 / 收藏」分组与删除操作，功能不丢 */}
                <View style={styles.listSection}>
                    <Sheets />
                </View>
            </View>
        </ScrollView>
    );
}

function EmptyHint(props: { text: string; color: string }) {
    return <Text style={[styles.emptyText, { color: props.color }]}>{props.text}</Text>;
}

const styles = StyleSheet.create({
    flex1: {
        flex: 1,
    },
    scrollContent: {
        // 底部留白交给 TabBar 之外的 MusicBar，这里只保留基础呼吸感
        paddingBottom: rpx(32),
    },
    inner: {
        width: "100%",
    },
    innerWide: {
        // 折叠展开 / 平板上避免内容横向拉得过散
        maxWidth: rpx(1160),
        alignSelf: "center",
    },
    section: {
        marginTop: rpx(28),
    },
    padded: {
        paddingHorizontal: rpx(32),
    },
    listSection: {
        marginTop: rpx(32),
    },
    emptyText: {
        fontSize: rpx(24),
        lineHeight: rpx(38),
    },
});
