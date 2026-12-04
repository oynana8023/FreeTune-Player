import { fileAsyncTransport, logger } from "react-native-logs";
import RNFS, { readDir, readFile } from "react-native-fs";
import pathConst from "@/constants/pathConst";
import Config from "../core/appConfig.ts";
import { addLog } from "@/lib/react-native-vdebug/src/log";
import { obs } from "@/core/observability";

const config = {
    transport: fileAsyncTransport,
    transportOptions: {
        FS: RNFS,
        filePath: pathConst.logPath,
        fileName: "error-log-{date-today}.log",
    },
    dateFormat: "local",
};

const traceConfig = {
    transport: fileAsyncTransport,
    transportOptions: {
        FS: RNFS,
        filePath: pathConst.logPath,
        fileName: "trace-log.log",
    },
    dateFormat: "local",
};

const log = logger.createLogger(config);
const traceLogger = logger.createLogger(traceConfig);

export function trace(
    desc: string,
    message?: any,
    level: "info" | "error" = "info",
) {
    // P0 可观测性：关键路径 trace 始终进内存环形缓冲（Release 也工作）
    obs[level === "error" ? "error" : "info"]("trace", desc, message);
    if (__DEV__) {
        console.log(desc, message);
    }
    // 特殊情况记录操作路径
    if (Config.getConfig("debug.traceLog")) {
        traceLogger[level]({
            desc,
            message,
        });
    }
}

export async function clearLog() {
    const files = await RNFS.readDir(pathConst.logPath);
    await Promise.all(
        files.map(async file => {
            if (file.isFile()) {
                try {
                    await RNFS.unlink(file.path);
                } catch {
                    // 文件可能已被删除，忽略
                }
            }
        }),
    );
}

export async function getErrorLogContent() {
    try {
        const files = await readDir(pathConst.logPath);
        const today = new Date();
        // 两天的错误日志
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);
        const todayLog = files.find(
            _ =>
                _.isFile() &&
                _.path.endsWith(
                    `error-log-${today.getDate()}-${
                        today.getMonth() + 1
                    }-${today.getFullYear()}.log`,
                ),
        );
        const yesterdayLog = files.find(
            _ =>
                _.isFile() &&
                _.path.endsWith(
                    `error-log-${yesterday.getDate()}-${
                        yesterday.getMonth() + 1
                    }-${yesterday.getFullYear()}.log`,
                ),
        );
        let logContent = "";
        if (todayLog) {
            logContent += await readFile(todayLog.path, "utf8");
        }
        if (yesterdayLog) {
            logContent += await readFile(yesterdayLog.path, "utf8");
        }
        return logContent;
    } catch {
        return "";
    }
}

export function errorLog(desc: string, message: any) {
    // P0 可观测性：错误始终进入内存环形缓冲（Release 也工作），
    // 不再受 debug.errorLog 开关限制——这才是线上问题能定位的关键。
    // 原文件落盘逻辑保留，仍由开关控制，避免 Release 频繁写盘。
    obs.error("errorLog", desc, message);
    if (Config.getConfig("debug.errorLog")) {
        log.error({
            desc,
            message,
        });
        trace(desc, message, "error");
    }
}

export function devLog(
    method: "log" | "error" | "warn" | "info",
    ...args: any[]
) {
    if (Config.getConfig("debug.devLog")) {
        addLog(method, args);
    }
}

/**
 * 诊断用：无条件把 JS 崩溃堆栈写入 crash.txt（与原生 CrashCatcher 同一文件）。
 * 由 bootstrap 的全局 ErrorUtils handler 调用，使 JS 层致命错误也能在下次启动的
 * 原生对话框里显示。
 */
export function writeCrashLog(err: any) {
    try {
        const stack =
            typeof err?.stack === "string"
                ? err.stack
                : `${err?.message ?? err}`;
        const line = `[JS ${new Date().toISOString()}] ${stack}\n`;
        // 使用同步写，崩溃后仍尽量落盘
        RNFS.appendFile(`${pathConst.basePath}crash.txt`, line, "utf8").catch(
            () => undefined,
        );
    } catch {
        // ignore
    }
}

export { log };
