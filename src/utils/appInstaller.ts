import pathConst from "@/constants/pathConst";
import {
    isApkInstallAvailable,
    canInstallUnknownApps,
    installApk,
    openInstallSettings,
} from "@/native/apkInstaller";
import { errorLog } from "@/utils/log";
import { getFileName } from "@/utils/fileUtils";
import {
    mkdir,
    exists,
    unlink,
    stat,
    moveFile,
    writeFile,
    readFile,
    read,
    downloadFile,
} from "react-native-fs";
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
/** APK 体积下限：小于此值视为残缺/损坏文件（正常 APK 至少数 MB） */
const MIN_VALID_APK_SIZE = 1024 * 1024;
/** 下载临时文件后缀：正式文件永远由临时文件校验通过后原子改名而来 */
const PART_SUFFIX = ".part";
/** 校验元数据后缀：记录下载来源与期望大小，只有校验通过才写 */
const META_SUFFIX = ".meta.json";

interface ApkMeta {
    url: string;
    size: number;
    completedAt: number;
}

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
 * APK 完整性校验（三重）：
 * 1. 文件存在且体积 > 下限；
 * 2. 有校验元数据，且来源 url 与期望大小吻合（证明是本次校验通过的完整包）；
 * 3. 文件尾部含 ZIP EOCD 签名「PK\x05\x06」——截断包/半截包一律没有。
 *
 * 三者缺一不可，杜绝「下载一半的残缺包被当成完整包直接安装」。
 */
export async function isCompleteApk(
    filePath: string,
    url: string,
): Promise<boolean> {
    try {
        if (!(await exists(filePath))) return false;
        const info = await stat(filePath);
        if (!info.isFile() || info.size <= MIN_VALID_APK_SIZE) return false;

        const metaPath = filePath + META_SUFFIX;
        if (!(await exists(metaPath))) return false;
        let meta: ApkMeta;
        try {
            meta = JSON.parse(await readFile(metaPath, "utf8"));
        } catch {
            return false;
        }
        if (
            !meta ||
            meta.url !== url ||
            typeof meta.size !== "number" ||
            meta.size !== info.size
        ) {
            return false;
        }

        // 读取文件尾部 64KB，从后向前找 ZIP EOCD 签名
        const tailLen = Math.min(65557, info.size);
        const tailBytes = decodeBase64(
            await read(
                filePath,
                tailLen,
                Math.max(0, info.size - tailLen),
                "base64",
            ),
        );
        if (!hasZipEocd(tailBytes)) return false;

        return true;
    } catch (e) {
        errorLog("APK 完整性校验失败", e);
        return false;
    }
}

/** base64 → Uint8Array（Hermes 无 Buffer，用 atob） */
function decodeBase64(b64: string): Uint8Array {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

/** 在尾部字节中查找 ZIP End-Of-Central-Directory 签名 0x50 0x4B 0x05 0x06 */
function hasZipEocd(bytes: Uint8Array): boolean {
    for (let i = bytes.length - 4; i >= 0; i--) {
        if (
            bytes[i] === 0x50 &&
            bytes[i + 1] === 0x4b &&
            bytes[i + 2] === 0x05 &&
            bytes[i + 3] === 0x06
        ) {
            return true;
        }
    }
    return false;
}

/** 清理某个 APK 的所有残留（正式文件、元数据、临时文件） */
async function cleanupApk(filePath: string) {
    for (const p of [filePath, filePath + META_SUFFIX, filePath + PART_SUFFIX]) {
        try {
            if (await exists(p)) await unlink(p);
        } catch {
            // ignore
        }
    }
}

/**
 * 判断本地是否已有可复用的完整 APK。
 * 保留此导出以兼容既有调用；必须使用严格校验，不再只看文件大小。
 */
export async function hasUsableApk(filePath: string, url?: string): Promise<boolean> {
    if (!url) return false;
    return isCompleteApk(filePath, url);
}

/**
 * 确保本地存在可安装的 APK：完整包则复用，否则清理所有残留后重新下载。
 * 下载先写临时文件，校验通过后原子改名为正式文件并写元数据；
 * 任何失败都会清理临时/残缺文件，杜绝下次误复用。
 */
async function prepareApk(
    options: DownloadApkOptions,
): Promise<{ filePath: string; reused: boolean }> {
    await ensureDir();
    const filePath = getApkPath(options.url, options.fileName);
    const partPath = filePath + PART_SUFFIX;

    // 已有完整包 → 直接复用
    if (await isCompleteApk(filePath, options.url)) {
        options.onProgress?.({ percent: 100, received: 1, total: 1 });
        return { filePath, reused: true };
    }

    // 无论残缺还是旧版本，全部清干净再下（含临时文件和元数据）
    await cleanupApk(filePath);

    let expectedSize = 0;
    try {
        const { promise } = downloadFile({
            fromUrl: options.url,
            toFile: partPath,
            background: true,
            begin: res => {
                expectedSize = res.contentLength ?? 0;
                options.onProgress?.({
                    percent: 0,
                    received: 0,
                    total: expectedSize,
                });
            },
            progress: res => {
                const total = res.contentLength ?? expectedSize ?? 0;
                const percent =
                    total > 0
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

        // 临时文件落盘后做严格校验：体积 + 服务端期望大小 + ZIP 结构
        const partInfo = await stat(partPath);
        if (
            partInfo.size <= MIN_VALID_APK_SIZE ||
            (expectedSize > 0 && Math.abs(partInfo.size - expectedSize) > 1)
        ) {
            throw new Error("下载文件不完整，请重试");
        }
        const partBytes = decodeBase64(
            await read(
                partPath,
                Math.min(65557, partInfo.size),
                Math.max(0, partInfo.size - Math.min(65557, partInfo.size)),
                "base64",
            ),
        );
        if (!hasZipEocd(partBytes)) {
            throw new Error("安装包校验失败，请重试");
        }

        // 校验通过：原子改名为正式文件，并写元数据
        await moveFile(partPath, filePath);
        await writeFile(
            filePath + META_SUFFIX,
            JSON.stringify({
                url: options.url,
                size: partInfo.size,
                completedAt: Date.now(),
            } as ApkMeta),
            "utf8",
        );

        options.onProgress?.({ percent: 100, received: 1, total: 1 });
        return { filePath, reused: false };
    } catch (e) {
        // 任何失败：清理残缺临时文件，保证下次一定重新下载
        try {
            if (await exists(partPath)) await unlink(partPath);
        } catch {
            // ignore
        }
        throw e;
    }
}

/** 检查安装权限并调起系统安装界面；安装前再校验一次，防止残缺包被安装 */
export async function installPreparedApk(
    filePath: string,
    url?: string,
): Promise<{ installLaunched: boolean; needInstallPermission: boolean }> {
    // 双保险：调起安装前再校验一次完整性，残缺包直接拒绝安装
    if (url && !(await isCompleteApk(filePath, url))) {
        await cleanupApk(filePath);
        throw new Error("安装包不完整或已损坏，请重新下载");
    }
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
    const { installLaunched, needInstallPermission } = await installPreparedApk(
        filePath,
        options.url,
    );
    return { filePath, installLaunched, needInstallPermission, reused };
}

export { isApkInstallAvailable };
