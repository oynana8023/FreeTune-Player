import { showDialog } from "@/components/dialogs/useDialog";
import PersistStatus from "@/utils/persistStatus";
import checkUpdate, { IUpdateApk } from "@/utils/checkUpdate";
import Toast from "@/utils/toast";
import { compare } from "compare-versions";
import { useEffect, useRef } from "react";
import i18n from "@/core/i18n";
import DeviceInfo from "react-native-device-info";
import { isApkInstallAvailable } from "@/native/apkInstaller";
import { errorLog } from "@/utils/log";

/** 根据设备 ABI 选择最合适的 APK 直链（arm64 优先，逐级回退到 universal） */
function pickApkUrl(apk?: IUpdateApk): string | undefined {
    if (!apk) return undefined;
    let abi = "";
    try {
        // supportedAbisSync 首个元素为设备主 ABI，如 arm64-v8a / armeabi-v7a
        abi = (DeviceInfo.supportedAbisSync?.()[0] ?? "").toLowerCase();
    } catch {
        // 取不到 ABI 时用 universal
    }
    if (abi.includes("arm64")) return apk.arm64 ?? apk.universal;
    if (abi.includes("armeabi") || abi === "armv7") return apk.arm32 ?? apk.universal;
    if (abi.includes("x86_64")) return apk.x64 ?? apk.universal;
    if (abi.includes("x86")) return apk.x86 ?? apk.universal;
    return apk.universal;
}

export const checkUpdateAndShowResult = (
    showToast = false,
    checkSkip = false,
) => {
    checkUpdate()
        .then(updateInfo => {
            if (updateInfo?.needUpdate) {
                const { data } = updateInfo;
                const skipVersion = PersistStatus.get("app.skipVersion");
                // 跳过版本可能被脏数据污染，比较失败不应中断更新提示
                if (checkSkip && skipVersion) {
                    try {
                        if (compare(skipVersion, data.version, ">=")) return;
                    } catch (e) {
                        errorLog("跳过版本号比较失败", String(e));
                    }
                }
                showDialog("DownloadDialog", {
                    version: data.version,
                    content: data.changeLog,
                    fromUrl: data.download[0],
                    backUrl: data.download[1],
                    apkUrl: isApkInstallAvailable
                        ? pickApkUrl(data.apk)
                        : undefined,
                });
            } else if (showToast) {
                Toast.success(i18n.t("checkUpdate.error.latestVersion"));
            }
        })
        .catch(e => errorLog("检查更新流程异常", e));
};

export default function (callOnMount = true) {
    // 用 ref 固定首帧值，既保持「只在挂载时检查一次」语义，又消除依赖告警
    const callOnMountRef = useRef(callOnMount);
    useEffect(() => {
        if (callOnMountRef.current) {
            checkUpdateAndShowResult(false, true);
        }
    }, []);

    return checkUpdateAndShowResult;
}
