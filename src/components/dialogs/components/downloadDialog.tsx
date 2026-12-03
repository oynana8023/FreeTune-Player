import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ScrollView, TouchableOpacity } from "react-native-gesture-handler";
import rpx, { vh } from "@/utils/rpx";
import openUrl from "@/utils/openUrl";
import Clipboard from "@react-native-clipboard/clipboard";
import { hideDialog } from "../useDialog";
import Checkbox from "@/components/base/checkbox";
import ThemeText from "@/components/base/themeText";
import Icon from "@/components/base/icon";
import Dialog from "./base";
import PersistStatus from "@/utils/persistStatus";
import { useI18N } from "@/core/i18n";
import { useTheme } from "@react-navigation/native";
import useColors from "@/hooks/useColors";
import { errorLog } from "@/utils/log";
import {
    downloadAndInstallApk,
    installPreparedApk,
    isApkInstallAvailable,
} from "@/utils/appInstaller";

interface IDownloadDialogProps {
    version: string;
    content: string[];
    fromUrl: string;
    backUrl?: string;
    /** 应用内直链下载 APK（Android 支持时显示「立即下载并安装」） */
    apkUrl?: string;
    /** APK 候选下载源（官方 + 加速镜像，按顺序自动回退） */
    apkUrls?: string[];
}

type InstallState =
    | { phase: "idle" }
    | { phase: "downloading"; percent: number }
    | { phase: "installing" }
    | { phase: "needPermission"; filePath: string }
    | { phase: "error"; message: string };

export default function DownloadDialog(props: IDownloadDialogProps) {
    const { content, fromUrl, backUrl, version, apkUrl, apkUrls } = props;
    // 候选源：优先用完整列表，退化到单 url
    const candidates = apkUrls?.length ? apkUrls : apkUrl ? [apkUrl] : [];
    const [skipState, setSkipState] = useState(false);
    const [install, setInstall] = useState<InstallState>({ phase: "idle" });

    const { t } = useI18N();
    const { dark } = useTheme();
    const colors = useColors();

    // 深色主题下 hero/log 都要跟着变，否则 #5A4738 落在 #322720 上几乎不可读
    const heroBg = dark ? "#3A2A22" : "#FBE3C6";
    const heroTitleColor = dark ? "#F6E7D8" : "#3B2E25";
    const heroSubColor = dark ? "#C7B2A0" : "#98836F";
    const versionColor = dark ? "#F0A07A" : "#C75F38";

    const canInlineInstall = isApkInstallAvailable && candidates.length > 0;

    const rememberSkip = () => {
        if (skipState) {
            PersistStatus.set("app.skipVersion", version);
        }
    };

    const startDownload = async () => {
        if (!candidates.length || install.phase === "downloading") return;
        setInstall({ phase: "downloading", percent: 0 });
        try {
            const result = await downloadAndInstallApk({
                url: candidates[0],
                apkUrls: candidates,
                onProgress: p =>
                    setInstall({ phase: "downloading", percent: p.percent }),
            });
            if (result.needInstallPermission) {
                // 记住已下载路径：用户去开权限回来后可直接安装，不再重下
                setInstall({
                    phase: "needPermission",
                    filePath: result.filePath,
                });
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

    // 已下载、仅缺权限时：直接调起安装，不再重新下载
    const retryInstall = async (filePath: string) => {
        setInstall({ phase: "installing" });
        try {
            // 传入候选源，安装前会用元数据 + ZIP 结构再校验一次，残缺包直接拦下
            const result = await installPreparedApk(filePath, candidates);
            if (result.needInstallPermission) {
                setInstall({ phase: "needPermission", filePath });
            } else {
                setInstall({ phase: "installing" });
            }
        } catch (e: any) {
            errorLog("安装已下载包失败", e);
            setInstall({
                phase: "error",
                message: e?.message ?? "安装失败，请重试",
            });
        }
    };

    const isBusy =
        install.phase === "downloading" || install.phase === "installing";

    const primaryLabel = (() => {
        switch (install.phase) {
        case "downloading":
            return `下载中 ${install.percent}%`;
        case "installing":
            return "正在安装…";
        case "needPermission":
            return "已下载，点此继续安装";
        case "error":
            return "下载失败，点击重试";
        default:
            return "立即下载并安装";
        }
    })();

    const onPrimaryPress = () => {
        if (install.phase === "needPermission") {
            retryInstall(install.filePath);
        } else if (install.phase === "error") {
            startDownload();
        } else {
            startDownload();
        }
    };

    return (
        <Dialog
            onDismiss={() => {
                rememberSkip();
                hideDialog();
            }}>
            {/* 顶部醒目头图 */}
            <View style={[style.hero, { backgroundColor: heroBg }]}>
                <View style={style.heroIconWrap}>
                    <Icon name="arrow-down-tray" size={rpx(52)} color="#fff" />
                </View>
                <View style={style.heroText}>
                    <ThemeText style={[style.heroTitle, { color: heroTitleColor }]}>发现新版本</ThemeText>
                    <View style={style.versionBadge}>
                        <ThemeText style={[style.versionText, { color: versionColor }]}>v{version}</ThemeText>
                    </View>
                </View>
                <ThemeText style={[style.heroSub, { color: heroSubColor }]}>新体验已就绪，立即更新吧</ThemeText>
            </View>

            {/* 更新日志：独立滚动区，不与任何按钮共用容器 */}
            <ScrollView style={style.logScroll} showsVerticalScrollIndicator>
                {content?.map?.((line, i) => (
                    <View key={`${i}-${line}`} style={style.logRow}>
                        <View style={style.logDot} />
                        <ThemeText style={[style.logText, { color: colors.text }]}>{line}</ThemeText>
                    </View>
                ))}
            </ScrollView>

            {/* 底部操作区：普通 View，避免 Dialog.Actions 的固定高度导致重叠 */}
            <View style={style.footer}>
                {canInlineInstall ? (
                    <>
                        <TouchableOpacity
                            style={style.primaryButton}
                            disabled={isBusy}
                            onPress={onPrimaryPress}>
                            <ThemeText style={style.primaryButtonText}>
                                {primaryLabel}
                            </ThemeText>
                        </TouchableOpacity>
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
                        {install.phase === "needPermission" && (
                            <ThemeText style={[style.hintText, { color: colors.textSecondary }]}>
                                请在系统设置中允许「安装未知应用」，返回后点上方按钮继续
                            </ThemeText>
                        )}
                        {install.phase === "error" && (
                            <ThemeText style={[style.errorText, dark ? { color: "#FF8A80" } : null]} numberOfLines={2}>
                                {install.message}
                            </ThemeText>
                        )}
                    </>
                ) : null}

                <View style={style.secondaryRow}>
                    <TouchableOpacity
                        style={style.skipGroup}
                        onPress={() => setSkipState(s => !s)}>
                        <Checkbox checked={skipState} />
                        <ThemeText style={[style.checkboxHint, { color: colors.textSecondary }]}>
                            {t("dialog.downloadDialog.skipThisVersion")}
                        </ThemeText>
                    </TouchableOpacity>
                    <View style={style.linkGroup}>
                        <TouchableOpacity
                            onPress={() => {
                                hideDialog();
                                rememberSkip();
                            }}>
                            <ThemeText style={[style.linkText, { color: colors.textSecondary }]}>
                                {t("common.cancel")}
                            </ThemeText>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={style.linkGap}
                            onPress={() => {
                                PersistStatus.set("app.skipVersion", undefined);
                                openUrl(fromUrl);
                                Clipboard.setString(fromUrl);
                            }}>
                            <ThemeText style={[style.linkText, { color: colors.textSecondary }]}>
                                {t("dialog.downloadDialog.downloadUsingBrowser")}
                            </ThemeText>
                        </TouchableOpacity>
                        {backUrl ? (
                            <TouchableOpacity
                                style={style.linkGap}
                                onPress={() => {
                                    PersistStatus.set("app.skipVersion", undefined);
                                    openUrl(backUrl);
                                    Clipboard.setString(backUrl);
                                }}>
                                <ThemeText style={[style.linkText, { color: colors.textSecondary }]}>
                                    {t("dialog.downloadDialog.backupUrl")}
                                </ThemeText>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                </View>
            </View>
        </Dialog>
    );
}

const style = StyleSheet.create({
    hero: {
        paddingHorizontal: rpx(32),
        paddingTop: rpx(32),
        paddingBottom: rpx(24),
        borderTopLeftRadius: rpx(24),
        borderTopRightRadius: rpx(24),
        backgroundColor: "#FBE3C6",
    },
    heroIconWrap: {
        width: rpx(84),
        height: rpx(84),
        borderRadius: rpx(24),
        backgroundColor: "#E8603C",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: rpx(18),
    },
    heroText: {
        flexDirection: "row",
        alignItems: "center",
    },
    heroTitle: {
        fontSize: rpx(40),
        fontWeight: "800",
        color: "#3B2E25",
    },
    versionBadge: {
        marginLeft: rpx(16),
        paddingHorizontal: rpx(14),
        paddingVertical: rpx(4),
        borderRadius: rpx(20),
        backgroundColor: "rgba(232,96,60,0.16)",
    },
    versionText: {
        fontSize: rpx(22),
        fontWeight: "700",
        color: "#C75F38",
    },
    heroSub: {
        fontSize: rpx(22),
        color: "#98836F",
        marginTop: rpx(8),
    },
    logScroll: {
        maxHeight: vh(30),
        paddingHorizontal: rpx(32),
        paddingTop: rpx(20),
    },
    logRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        marginBottom: rpx(16),
    },
    logDot: {
        width: rpx(10),
        height: rpx(10),
        borderRadius: rpx(5),
        backgroundColor: "#E8935F",
        marginTop: rpx(11),
        marginRight: rpx(14),
    },
    logText: {
        flex: 1,
        fontSize: rpx(23),
        lineHeight: rpx(36),
        color: "#5A4738",
    },
    footer: {
        paddingHorizontal: rpx(32),
        paddingTop: rpx(8),
        paddingBottom: rpx(28),
    },
    primaryButton: {
        borderRadius: rpx(16),
        paddingVertical: rpx(20),
        alignItems: "center",
        backgroundColor: "#E8603C",
    },
    primaryButtonText: {
        color: "#FFFFFF",
        fontSize: rpx(26),
        fontWeight: "700",
    },
    progressTrack: {
        height: rpx(8),
        borderRadius: rpx(4),
        backgroundColor: "rgba(150,105,70,0.18)",
        overflow: "hidden",
        marginTop: rpx(12),
    },
    progressFill: {
        height: "100%",
        backgroundColor: "#E8935F",
    },
    hintText: {
        fontSize: rpx(20),
        color: "#98836F",
        lineHeight: rpx(30),
        marginTop: rpx(12),
    },
    errorText: {
        fontSize: rpx(20),
        color: "#D32F2F",
        marginTop: rpx(12),
    },
    secondaryRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: rpx(20),
    },
    skipGroup: {
        flexDirection: "row",
        alignItems: "center",
        flexShrink: 0,
    },
    checkboxHint: {
        fontSize: rpx(20),
        color: "#98836F",
        marginLeft: rpx(10),
    },
    linkGroup: {
        flexDirection: "row",
        alignItems: "center",
        flexShrink: 0,
    },
    linkGap: {
        marginLeft: rpx(20),
    },
    linkText: {
        fontSize: rpx(20),
        color: "#98836F",
    },
});
