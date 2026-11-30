import axios from "axios";
import { compare } from "compare-versions";
import DeviceInfo from "react-native-device-info";

/**
 * 版本检查（FreeTune Community）
 *
 * 上游检查的是 maotoumao/MusicFree 的版本清单，直接沿用会把用户导向上游安装包，
 * 既与本项目无关，也会提示一个「装了也不是这个 App」的更新。
 * 这里改为读取本仓库的 release/version.json：发布新版本时更新该文件即可。
 */
const updateList = [
    "https://raw.githubusercontent.com/oynana8023/FreeTune-Player/main/release/version.json",
];

interface IUpdateInfo {
    needUpdate: boolean;
    data: {
        version: string;
        changeLog: string[];
        download: string[];
    };
}

export default async function checkUpdate(): Promise<IUpdateInfo | undefined> {
    const currentVersion = DeviceInfo.getVersion();
    for (let i = 0; i < updateList.length; ++i) {
        try {
            const rawInfo = (
                await axios.get(updateList[i], { timeout: 8000 })
            ).data;
            if (rawInfo?.version && compare(rawInfo.version, currentVersion, ">")) {
                return {
                    needUpdate: true,
                    data: rawInfo,
                };
            }
            // 已是最新：不需要更新
            return undefined;
        } catch {}
    }
}
