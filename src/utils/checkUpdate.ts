import axios from "axios";
import { compare } from "compare-versions";
import DeviceInfo from "react-native-device-info";
import { errorLog } from "@/utils/log";

/**
 * 版本检查（FreeTune 独立维护版）
 *
 * 上游检查的是 maotoumao/MusicFree 的版本清单，直接沿用会把用户导导向上游安装包，
 * 既与本项目无关，也会提示一个「装了也不是这个 App」的更新。
 * 这里改为读取本仓库的 release/version.json：发布新版本时更新该文件即可。
 *
 * 多源冗余：国内网络下 GitHub 各 CDN 的连通性差异很大（raw 常被墙、jsdelivr 偶发超时），
 * 因此并列请求多个镜像，取所有源中版本号最高的一份。只要有一个源返回合法数据，
 * 就视为「已连通」；全部失败才返回 reachable=false，供上层区分「无更新」和「连不上」。
 */
interface IUpdateSource {
    url: string;
    /** GitHub contents API 需要 raw accept 头，其余源不需要 */
    headers?: Record<string, string>;
}

const updateSources: IUpdateSource[] = [
    { url: "https://raw.githubusercontent.com/oynana8023/FreeTune-Player/main/release/version.json" },
    { url: "https://cdn.jsdelivr.net/gh/oynana8023/FreeTune-Player@main/release/version.json" },
    { url: "https://fastly.jsdelivr.net/gh/oynana8023/FreeTune-Player@main/release/version.json" },
    {
        url: "https://api.github.com/repos/oynana8023/FreeTune-Player/contents/release/version.json",
        headers: { Accept: "application/vnd.github.raw" },
    },
];

/** release/version.json 中 APK 直链配置：按 ABI 精确匹配 + universal 兜底 */
export interface IUpdateApk {
    arm64?: string;
    arm32?: string;
    x64?: string;
    x86?: string;
    universal?: string;
}

export interface IUpdateInfo {
    needUpdate: boolean;
    /** 是否至少有一个更新源成功返回数据（false 表示网络不可达，而非「已是最新」） */
    reachable: boolean;
    data: {
        version: string;
        changeLog: string[];
        download: string[];
        /** 应用内直接下载用的 APK 直链（可选，缺省则只提供浏览器下载） */
        apk?: IUpdateApk;
    };
}

/** 兼容 axios 拿到的是对象还是 JSON 字符串；校验必要字段，脏数据直接忽略 */
function parseInfo(raw: unknown): IUpdateInfo["data"] | undefined {
    let obj = raw;
    if (typeof obj === "string") {
        try {
            obj = JSON.parse(obj);
        } catch {
            return undefined;
        }
    }
    if (!obj || typeof obj !== "object") return undefined;
    const info = obj as Partial<IUpdateInfo["data"]>;
    if (
        typeof info.version === "string" &&
        Array.isArray(info.changeLog) &&
        Array.isArray(info.download) &&
        info.download.length > 0
    ) {
        return info as IUpdateInfo["data"];
    }
    return undefined;
}

export default async function checkUpdate(): Promise<IUpdateInfo | undefined> {
    let currentVersion: string;
    try {
        currentVersion = DeviceInfo.getVersion();
    } catch (e) {
        errorLog("获取当前版本失败", String(e));
        return undefined;
    }

    // 并发请求所有更新源；单源失败不影响其它源
    const infos = await Promise.all(
        updateSources.map(async source => {
            try {
                const resp = await axios.get(source.url, {
                    timeout: 8000,
                    headers: source.headers,
                });
                const info = parseInfo(resp?.data);
                if (!info) {
                    errorLog("更新源返回数据格式异常", source.url);
                }
                return info;
            } catch (e) {
                // 单源失败是常态（网络/CDN），记录具体源便于定位，不影响其它源
                errorLog("更新源请求失败", `${source.url} ${String(e)}`);
                return undefined;
            }
        }),
    );

    // 取版本号最高的一份（compare 对非法版本串抛错，这里容错忽略）
    let latest: IUpdateInfo["data"] | undefined;
    for (const info of infos) {
        if (!info) continue;
        try {
            if (!latest || compare(info.version, latest.version, ">")) {
                latest = info;
            }
        } catch {
            // 非法版本串跳过
        }
    }

    // 全部源都失败：返回 reachable=false，让上层明确提示「无法连接」而不是误报「已是最新」
    if (!latest) {
        return { needUpdate: false, reachable: false } as IUpdateInfo;
    }

    try {
        if (compare(latest.version, currentVersion, ">")) {
            return { needUpdate: true, reachable: true, data: latest };
        }
    } catch {
        // 版本格式异常时按「无需更新」处理，避免打扰用户
    }
    return { needUpdate: false, reachable: true, data: latest };
}
