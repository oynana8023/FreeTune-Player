import pathConst from "@/constants/pathConst";
import {
    isApkInstallAvailable,
    canInstallUnknownApps,
    installApk,
    openInstallSettings,
} from "@/native/apkInstaller";
import { errorLog } from "@/utils/log";
import { mkdir, exists, unlink, downloadFile } from "react-native-fs";
import { Platform } from "react-native";

export interface DownloadProgress {
    /** 0-100 */
    percent: number;
    /** 已下载字节 */
    received: number;
    /** 总字节（若服务端未返回则为 0） */
    total: number;
}

export interface DownloadApkOptions {
    /** APK 直链 */
    url: string;
    /** 保存文件名 */
    fileName?: string;
    /** 下载进度回调 */
    onProgress?: (p: DownloadProgress) => void;
}

export interface DownloadApkResult {
    /** 下载成功后 APK 的绝对路径 */
    filePath: string;
    /** 是否已调起系统安装界面 */
    installLaunched: boolean;
    /** 是否需要用户先去开启「安装未知应用」权限 */
    needInstallPermission: boolean;
}

const APK_DIR = `${pathConst.basePath}/update`;

/** 确保 APK 下载目录存在 */
async function ensureDir() {
    if (!(await exists(APK_DIR))) {
        await mkdir(APK_DIR);
    }
}

/** 从直链推断 APK 文件名，兜底固定名 */
function fileNameFromUrl(url: string): string {
    try {
        const name = decodeURIComponent(url.split("?")[0].split("/").pop() ?? "");
        if (name && name.toLowerCase().endsWith(".apk")) return name;
    } catch {
        // ignore
    }
    return "freetune-update.apk";
}

/**
 * 下载 APK 到应用私有目录，并在 Android 上调起系统安装界面。
 *
 * 流程：下载（带进度）→ 校验文件 → 检查安装未知应用权限 →
 *   有权限则直接调起安装；无权限则打开系统设置页并告知用户。
 * iOS 不支持侧载，调用方应改用浏览器/App Store 入口，本函数会抛错。
 */
export async function downloadAndInstallApk(
    options: DownloadApkOptions,
): Promise<DownloadApkResult> {
    if (Platform.OS !== "android" || !isApkInstallAvailable) {
        throw new Error("当前平台不支持应用内安装");
    }
    await ensureDir();
    const fileName = options.fileName ?? fileNameFromUrl(options.url);
    const filePath = `${APK_DIR}/${fileName}`;

    // 清理旧的同名文件，避免残留导致安装到旧版本
    if (await exists(filePath)) {
        try {
            await unlink(filePath);
        } catch {
            // ignore
        }
    }

    const { promise } = downloadFile({
        fromUrl: options.url,
        toFile: filePath,
        background: true,
        begin: res => {
            options.onProgress?.({
                percent: 0,
                received: 0,
                total: res.contentLength ?? 0,
            });
        },
        progress: res => {
            const total = res.contentLength ?? 0;
            const percent = total > 0
                ? Math.min(100, Math.round((res.bytesWritten / total) * 100))
                : 0;
            options.onProgress?.({
                percent,
                received: res.bytesWritten,
                total,
            });
        },
    });

    const result = await promise;
    if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(`下载失败（HTTP ${result.statusCode}）`);
    }
    if (!(await exists(filePath))) {
        throw new Error("下载完成但文件不存在");
    }

    options.onProgress?.({ percent: 100, received: 1, total: 1 });

    // 检查「安装未知应用」权限
    const allowed = await canInstallUnknownApps();
    if (!allowed) {
        await openInstallSettings();
        return { filePath, installLaunched: false, needInstallPermission: true };
    }

    try {
        await installApk(filePath);
        return { filePath, installLaunched: true, needInstallPermission: false };
    } catch (e) {
        errorLog("调起安装失败", e);
        throw e;
    }
}

export { isApkInstallAvailable };
