import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import ListItem from "@/components/base/listItem";
import ThemeText from "@/components/base/themeText";
import { sizeFormatter } from "@/utils/fileUtils";
import Downloader, {
    DownloadFailReason,
    DownloadStatus,
    useDownloadQueue,
    useDownloadTask,
} from "@/core/downloader";
import { FlashList } from "@shopify/flash-list";
import { useI18N } from "@/core/i18n";

interface DownloadingListItemProps {
    musicItem: IMusic.IMusicItem;
}
function DownloadingListItem(props: DownloadingListItemProps) {
    const { musicItem } = props;
    const taskInfo = useDownloadTask(musicItem);
    const { t } = useI18N();

    // 队列里的任务正常都带 taskInfo；缺失时按“等待中”处理，不要误报失败
    const status = taskInfo?.status ?? DownloadStatus.Pending;

    let description = "";

    if (status === DownloadStatus.Error) {
        const reason = taskInfo?.errorReason;

        if (reason === DownloadFailReason.NoWritePermission) {
            description = t("downloading.downloadFailReason.noWritePermission");
        } else if (reason === DownloadFailReason.FailToFetchSource) {
            description = t("downloading.downloadFailReason.failToFetchSource");
        } else {
            description = t("downloading.downloadFailReason.unknown");
        }
    } else if (status === DownloadStatus.Completed) {
        description = t("downloading.downloadStatus.completed");
    } else if (status === DownloadStatus.Downloading) {
        const progress = taskInfo?.downloadedSize
            ? sizeFormatter(taskInfo.downloadedSize)
            : "-";
        const totalSize = taskInfo?.fileSize
            ? sizeFormatter(taskInfo.fileSize)
            : "-";

        description = t("downloading.downloadStatus.downloadProgress", {
            progress,
            totalSize,
        });
    } else if (status === DownloadStatus.Pending) {
        description = t("downloading.downloadStatus.pending");
    } else if (status === DownloadStatus.Preparing) {
        description = t("downloading.downloadStatus.preparing");
    }

    const canRetry = status === DownloadStatus.Error;
    const canRemove =
        status === DownloadStatus.Error || status === DownloadStatus.Pending;

    return (
        <ListItem withHorizontalPadding>
            <ListItem.Content
                title={musicItem.title}
                description={description}
            />
            {(canRetry || canRemove) && (
                <View style={styles.actions}>
                    {canRetry && (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t("common.retry")}
                            hitSlop={8}
                            onPress={() => Downloader.retry(musicItem)}
                            style={({ pressed }) => [
                                styles.actionBtn,
                                { opacity: pressed ? 0.6 : 1 },
                            ]}>
                            <ThemeText
                                fontSize="description"
                                fontColor="primary">
                                {t("common.retry")}
                            </ThemeText>
                        </Pressable>
                    )}
                    {canRemove && (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t("common.delete")}
                            hitSlop={8}
                            onPress={() => Downloader.remove(musicItem)}
                            style={({ pressed }) => [
                                styles.actionBtn,
                                { opacity: pressed ? 0.6 : 1 },
                            ]}>
                            <ThemeText
                                fontSize="description"
                                fontColor="textSecondary">
                                {t("common.delete")}
                            </ThemeText>
                        </Pressable>
                    )}
                </View>
            )}
        </ListItem>
    );
}

export default function DownloadingList() {
    const downloadQueue = useDownloadQueue();

    return (
        <View style={style.wrapper}>
            <FlashList
                style={style.downloading}
                data={downloadQueue}
                keyExtractor={_ => `dl${_.platform}.${_.id}`}
                renderItem={({ item }) => {
                    return <DownloadingListItem musicItem={item} />;
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    actions: {
        flexDirection: "row",
        alignItems: "center",
        flexShrink: 0,
    },
    actionBtn: {
        paddingHorizontal: rpx(12),
        paddingVertical: rpx(8),
        marginLeft: rpx(4),
    },
});

const style = StyleSheet.create({
    wrapper: {
        width: rpx(750),
        flex: 1,
    },
    downloading: {
        flexGrow: 0,
    },
});
