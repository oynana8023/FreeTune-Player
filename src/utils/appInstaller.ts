import pathConst from "@/constants/pathConst";
import {
    isApkInstallAvailable,
    canInstallUnknownApps,
    installApk,
    openInstallSettings,
} from "@/native/apkInstaller";
import { errorLog } from "@/utils/log";
import { getFileName } from "@/utils/fileUtils";
import { mkdir, exists, unlink, stat, downloadFile } from "react-native-fs";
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
    /** 本次是否复用了已下载的安装包（未重新下载） */
    reused: boolean;
}

const APK_DIR = `${pathConst.basePath}/update`;
/** APK 体积下限：小于此值视为残缺/损坏文件，需重新下载（正常 APK 至少数 MB） */
const MIN_VALID_APK_SIZE = 1024 * 1024;

/** 确保 APK 下载目录存在 */
async function ensureDir() {
    if (!(await exists(APK_DIR))) {
        await mkdir(APK_DIR);
    }
}

/** 从直链推断 APK 文件名，兜底固定名（复用通用 getFileName，避免重复实现） */
function fileNameFromUrl(url: string): string {
    try {
        const name = decodeURIComponent(getFileName(url.split("?")[0]));
        if (name && name.toLowerCase().endsWith(".apk")) return name;
    } catch {
        // ignore
    }
    return "freetune-update.apk";
}

/** 由 url 得到本机保存路径（供下载前复用判断与安装共用） */
export function getApkPath(url: string, fileName?: string): string {
    return `${APK_DIR}/${fileName ?? fileNameFromUrl(url)}`;
}

/**
 * 判断本地是否已有可复用的 APK：文件存在且体积大于下限。
 * 用于避免「下载完→未授权→开启权限返回→又重新下载一次」。
 */
export async function hasUsableApk(filePath: string): Promise<boolean> {
    try {
        if (!(await exists(filePath))) return false;
        const info = await stat(filePath);
        return info.isFile() && info.size > MIN_VALID_APK_SIZE;
    } catch {
        return false;
    }
}

/**
 * 确保本地存在可安装的 APK：已有有效文件则直接复用（不删不重下），
 * 否则清理残缺文件后重新下载。文件名带版本号，天然区分版本，不会安装到旧包。
 */
async function prepareApk(
    options: DownloadApkOptions,
): Promise<{ filePath: string; reused: boolean }> {
    await ensureDir();
    const filePath = getApkPath(options.url, options.fileName);

    // 已有完整安装包 → 直接复用，跳过下载
    if (await hasUsableApk(filePath)) {
        options.onProgress?.({ percent: 100, received: 1, total: 1 });
        return { filePath, reused: true };
    }

    // 存在但残缺 → 删除后重下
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
    if (!(await hasUsableApk(filePath))) {
        throw new Error("下载完成但文件无效，请重试");
    }

    options.onProgress?.({ percent: 100, received: 1, total: 1 });
    return { filePath, reused: false };
}

/** 检查安装权限并调起系统安装界面；无权限时打开系统设置页 */
export async function installPreparedApk(
    filePath: string,
): Promise<{ installLaunched: boolean; needInstallPermission: boolean }> {
    const allowed = await canInstallUnknownApps();
    if (!allowed) {
        await openInstallSettings();
        return { installLaunched: false, needInstallPermission: true };
    }
    try {
        await installApk(filePath);
        return { installLaunched: true, needInstallPermission: false };
    } catch (e) {
        errorLog("调起安装失败", e);
        throw e;
    }
}

/**
 * 一步到位：确保本地有包（优先复用）→ 检查权限 → 调起安装。
 * iOS 不支持侧载，调用方应改用浏览器入口。
 */
export async function downloadAndInstallApk(
    options: DownloadApkOptions,
): Promise<DownloadApkResult> {
    if (Platform.OS !== "android" || !isApkInstallAvailable) {
        throw new Error("当前平台不支持应用内安装");
    }
    const { filePath, reused } = await prepareApk(options);
    const { installLaunched, needInstallPermission } =
        await installPreparedApk(filePath);
    return { filePath, installLaunched, needInstallPermission, reused };
}

export { isApkInstallAvailable };
