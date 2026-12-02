import React, { useState } from "react";
import ThemeText from "@/components/base/themeText";
import { StyleSheet, View } from "react-native";
import rpx, { vh } from "@/utils/rpx";
import openUrl from "@/utils/openUrl";
import Clipboard from "@react-native-clipboard/clipboard";
import { ScrollView, TouchableOpacity } from "react-native-gesture-handler";
import { hideDialog } from "../useDialog";
import Checkbox from "@/components/base/checkbox";
import Button from "@/components/base/textButton.tsx";
import Dialog from "./base";
import PersistStatus from "@/utils/persistStatus";
import { useI18N } from "@/core/i18n";
import { errorLog } from "@/utils/log";
import {
    downloadAndInstallApk,
    isApkInstallAvailable,
} from "@/utils/appInstaller";

interface IDownloadDialogProps {
    version: string;
    content: string[];
    fromUrl: string;
    backUrl?: string;
    /** 应用内直链下载 APK（Android 支持时显示「立即下载并安装」） */
    apkUrl?: string;
}

type InstallState =
    | { phase: "idle" }
    | { phase: "downloading"; percent: number }
    | { phase: "installing" }
    | { phase: "needPermission" }
    | { phase: "error"; message: string };

export default function DownloadDialog(props: IDownloadDialogProps) {
    const { content, fromUrl, backUrl, version, apkUrl } = props;
    const [skipState, setSkipState] = useState(false);
    const [install, setInstall] = useState<InstallState>({ phase: "idle" });

    const { t } = useI18N();

    // 是否展示应用内安装：Android 且有原生能力且有 APK 直链
    const canInlineInstall = isApkInstallAvailable && !!apkUrl;

    const rememberSkip = () => {
        if (skipState) {
            PersistStatus.set("app.skipVersion", version);
        }
    };

    const startDownload = async () => {
        if (!apkUrl || install.phase === "downloading") return;
        setInstall({ phase: "downloading", percent: 0 });
        try {
            const result = await downloadAndInstallApk({
                url: apkUrl,
                onProgress: p =>
                    setInstall({ phase: "downloading", percent: p.percent }),
            });
            if (result.needInstallPermission) {
                setInstall({ phase: "needPermission" });
            } else if (result.installLaunched) {
                setInstall({ phase: "installing" });
            } else {
                setInstall({ phase: "idle" });
            }
        } catch (e: any) {
            errorLog("应用内更新失败", e);
            setInstall({
                phase: "error",
                message: e?.message ?? "下载失败，请重试或使用浏览器下载",
            });
        }
    };

    return (
        <Dialog
            onDismiss={() => {
                rememberSkip();
                hideDialog();
            }}>
            <Dialog.Title stringContent>{t("dialog.downloadDialog.title", {
                version: version,
            })}</Dialog.Title>
            <ScrollView style={style.scrollView}>
                {content?.map?.(_ => (
                    <ThemeText key={_} style={style.item}>
                        {_}
                    </ThemeText>
                ))}
            </ScrollView>
            <Dialog.Actions style={style.dialogActions}>
                <TouchableOpacity
                    onPress={() => {
                        setSkipState(state => !state);
                    }}>
                    <View style={style.checkboxGroup}>
                        <Checkbox checked={skipState} />
                        <ThemeText style={style.checkboxHint}>
                            {t("dialog.downloadDialog.skipThisVersion")}
                        </ThemeText>
                    </View>
                </TouchableOpacity>

                {/* 应用内直接下载并安装（Android） */}
                {canInlineInstall && (
                    <TouchableOpacity
                        style={style.primaryButton}
                        disabled={
                            install.phase === "downloading" ||
                            install.phase === "installing"
                        }
                        onPress={startDownload}>
                        <ThemeText style={style.primaryButtonText}>
                            {install.phase === "downloading"
                                ? `下载中 ${install.percent}%`
                                : install.phase === "installing"
                                    ? "正在安装…"
                                    : install.phase === "needPermission"
                                        ? "已打开设置，请允许安装后重试"
                                        : install.phase === "error"
                                            ? "下载失败，点击重试"
                                            : "立即下载并安装"}
                        </ThemeText>
                    </TouchableOpacity>
                )}
                {install.phase === "downloading" && (
                    <View style={style.progressTrack}>
                        <View
                            style={[
                                style.progressFill,
                                { width: `${install.percent}%` },
                            ]}
                        />
                    </View>
                )}
                {install.phase === "error" && (
                    <ThemeText style={style.errorText} numberOfLines={2}>
                        {install.message}
                    </ThemeText>
                )}

                <View style={style.buttonGroup}>
                    <Button
                        style={style.button}
                        onPress={() => {
                            hideDialog();
                            rememberSkip();
                        }}>
                        {t("common.cancel")}
                    </Button>
                    <Button
                        style={style.button}
                        onPress={() => {
                            PersistStatus.set("app.skipVersion", undefined);
                            openUrl(fromUrl);
                            Clipboard.setString(fromUrl);
                        }}>
                        {t("dialog.downloadDialog.downloadUsingBrowser")}
                    </Button>
                    {backUrl && (
                        <Button
                            style={style.button}
                            onPress={() => {
                                PersistStatus.set("app.skipVersion", undefined);
                                openUrl(backUrl);
                                Clipboard.setString(backUrl);
                            }}>
                            {t("dialog.downloadDialog.backupUrl")}
                        </Button>
                    )}
                </View>
            </Dialog.Actions>
        </Dialog>
    );
}

const style = StyleSheet.create({
    item: {
        marginBottom: rpx(20),
        lineHeight: rpx(36),
    },
    content: {
        flex: 1,
        maxHeight: vh(50),
    },
    scrollView: {
        maxHeight: vh(34),
        paddingHorizontal: rpx(26),
    },
    dialogActions: {
        marginTop: rpx(20),
        flexDirection: "column",
        alignItems: "stretch",
    },
    checkboxGroup: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: rpx(12),
    },
    primaryButton: {
        backgroundColor: "#E8603C",
        borderRadius: rpx(12),
        paddingVertical: rpx(18),
        alignItems: "center",
        marginBottom: rpx(8),
    },
    primaryButtonText: {
        color: "#FFFFFF",
        fontSize: rpx(24),
        fontWeight: "700",
    },
    progressTrack: {
        height: rpx(8),
        borderRadius: rpx(4),
        backgroundColor: "rgba(128,128,128,0.25)",
        overflow: "hidden",
        marginBottom: rpx(8),
    },
    progressFill: {
        height: "100%",
        backgroundColor: "#E8603C",
    },
    errorText: {
        color: "#D32F2F",
        fontSize: rpx(19),
        marginBottom: rpx(8),
    },
    buttonGroup: {
        flexDirection: "row",
        alignItems: "center",
        width: "100%",
        justifyContent: "flex-end",
    },
    checkboxHint: {
        marginLeft: rpx(12),
    },
    button: {
        paddingLeft: rpx(28),
        paddingVertical: rpx(14),
        marginLeft: rpx(16),
        alignItems: "flex-end",
    },
});
