/**
 * Observability —— 可观测性底座（v1.0.4.0 / P0）
 *
 * 目标：让任何线上问题都能「先有证据，再定位」，不再靠用户抓 logcat 反推 JS 行为。
 *
 * 设计原则：
 *  1. 零依赖、零副作用：纯内存环形缓冲，写入是 O(1)，不影响播放性能。
 *  2. Release 也工作：不依赖 __DEV__，关键路径（状态转移/失败决策/音源解析）
 *     默认记录；普通 info 可按需关闭。
 *  3. 结构化：每条事件带时间戳、级别、模块标签、事件名、附加数据，
 *     导出为可读文本，方便用户一键反馈或直接阅读。
 *  4. 有界：环形缓冲固定容量，超出自动淘汰最旧，绝不无限增长。
 *
 * 能力边界（维护须知）：
 *  - 缓冲是纯内存的，App 进程退出/崩溃后即丢失。它服务于"出问题后手动导出反馈"
 *    与"运行期回放状态轨迹"，不覆盖 native 崩溃瞬间（那类场景仍依赖 logcat /
 *    crash 日志）。若未来需要崩溃前落盘，应在此加异步节流写盘，而非同步写。
 *
 * 使用：
 *   import { obs } from "@/core/observability";
 *   obs.state("LOADING", "PLAYING", { reason: "起播成功" });
 *   obs.error("source", "坏链被拦截", { url });
 *   const text = obs.exportText();
 */

export type ObsLevel = "info" | "warn" | "error" | "state";

export interface ObsEvent {
    /** 单调递增序号，便于观察事件先后 */
    seq: number;
    /** ISO 时间 */
    t: string;
    /** 级别 */
    level: ObsLevel;
    /** 模块标签，如 player / source / recovery / notification */
    tag: string;
    /** 事件名 */
    event: string;
    /** 附加数据（会被安全序列化） */
    data?: unknown;
}

class Observability {
    private buffer: ObsEvent[] = [];
    private capacity = 400;
    private seq = 0;
    /** Release 关键路径默认开；info 级也可记录（内存成本极低） */
    private enabled = true;

    /** 记录一条结构化事件 */
    private push(level: ObsLevel, tag: string, event: string, data?: unknown) {
        if (!this.enabled) return;
        try {
            const item: ObsEvent = {
                seq: ++this.seq,
                t: new Date().toISOString(),
                level,
                tag,
                event,
                data,
            };
            this.buffer.push(item);
            if (this.buffer.length > this.capacity) {
                // 超出容量，丢弃最旧的 1 条（保持有界）
                this.buffer.shift();
            }
        } catch {
            // 可观测性本身绝不能影响业务：序列化/写入失败一律静默
        }
    }

    info(tag: string, event: string, data?: unknown) {
        this.push("info", tag, event, data);
    }

    warn(tag: string, event: string, data?: unknown) {
        this.push("warn", tag, event, data);
    }

    error(tag: string, event: string, data?: unknown) {
        this.push("error", tag, event, data);
    }

    /** 状态转移专用：from → to，方便回放状态机轨迹 */
    state(from: string, to: string, data?: unknown) {
        this.push("state", "player", `${from}→${to}`, data);
    }

    /** 读取快照（只读副本） */
    snapshot(): ObsEvent[] {
        return this.buffer.slice();
    }

    /** 导出为可读文本（供一键反馈 / 日志查看） */
    exportText(): string {
        const header = [
            "===== FreeTune 诊断日志 (P0 Observability) =====",
            `导出时间: ${new Date().toLocaleString("zh-CN")}`,
            `事件条数: ${this.buffer.length}`,
            "================================================",
        ].join("\n");
        const lines = this.buffer.map(e => {
            let extra = "";
            if (e.data !== undefined) {
                try {
                    extra = " | " + JSON.stringify(e.data);
                } catch {
                    extra = " | [data 无法序列化]";
                }
            }
            return `[${e.t}] #${e.seq} ${e.level.toUpperCase()} [${e.tag}] ${e.event}${extra}`;
        });
        return `${header}\n${lines.join("\n")}\n`;
    }

    /** 清空缓冲 */
    clear() {
        this.buffer = [];
    }

    /** 按需开关（默认开；关闭后不再写入，已有记录保留） */
    setEnabled(v: boolean) {
        this.enabled = v;
    }
}

export const obs = new Observability();
export default obs;
