/**
 * 诊断日志导出（v1.0.4.0 / P0）
 * 把 observability 环形缓冲导出为文件并调起系统分享，方便用户一键反馈问题。
 */
import RNFS from "react-native-fs";
import Share from "react-native-share";
import pathConst from "@/constants/pathConst";
import { obs } from "@/core/observability";

/** 导出诊断日志为 .txt 文件并返回路径 */
export async function exportDiagnosticsFile(): Promise<string> {
    const dir = pathConst.logPath;
    try {
        const exists = await RNFS.exists(dir);
        if (!exists) {
            await RNFS.mkdir(dir);
        }
    } catch {
        // 目录可能已存在，忽略
    }
    const fileName = `freetune-diag-${Date.now()}.txt`;
    const filePath = `${dir}${fileName}`;
    await RNFS.writeFile(filePath, obs.exportText(), "utf8");
    return filePath;
}

/** 调起系统分享，导出诊断日志 */
export async function shareDiagnostics(): Promise<void> {
    const filePath = await exportDiagnosticsFile();
    await Share.open({
        title: "FreeTune 诊断日志",
        subject: "FreeTune 诊断日志",
        url: `file://${filePath}`,
        type: "text/plain",
        failOnCancel: false,
    });
}
