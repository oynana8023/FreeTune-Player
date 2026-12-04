/**
 * 播放状态机（v1.0.4.0 / P1）—— 单一事实来源
 *
 * 目标：把散落在 TrackPlayer 类（9 字段）与 service（6 变量）的播放状态，
 * 收敛为一个明确的有限状态机。任何状态变化都经过 transition() 唯一入口，
 * 自动记录到 observability，从而：
 *  - 任何时候都能回答"现在什么状态、怎么到的这里"；
 *  - 为 P3 恢复器提供决策依据（起播即失败 vs 中途断流）；
 *  - 为 P4 通知适配层提供稳定的"展示最小状态"。
 *
 * 本阶段是「影子状态机」：只镜像 RNTP 的播放状态，不接管播放器控制，
 * 因此对现有功能零影响。
 *
 * 当前驱动模型（避免双写失真）：
 *  - mirror()：由 service 的 RNTP PlaybackState 事件驱动，是底层状态的唯一权威；
 *  - note()：由业务决策（失败/成功）注入可观测事件，不改状态；
 *  - transition()：完整转移表作为能力储备保留，供未来状态机接管控制时使用。
 */
import { obs } from "@/core/observability";

export enum PlayState {
    IDLE = "IDLE",
    LOADING = "LOADING",
    PLAYING = "PLAYING",
    BUFFERING = "BUFFERING",
    PAUSED = "PAUSED",
    ERROR = "ERROR",
    SKIPPING = "SKIPPING",
}

export enum PlayEvent {
    PLAY = "PLAY",           // 用户/系统请求播放
    READY = "READY",         // 起播成功出声
    STALL = "STALL",         // 缓冲/断流
    PAUSE = "PAUSE",         // 用户暂停
    ERROR = "ERROR",         // 播放失败/坏链
    NEXT = "NEXT",           // 切下一首
    RESET = "RESET",         // 清空/停止
}

/** 状态转移表：未列出的组合视为非法（保持当前状态，仅记录告警） */
const TRANSITIONS: Record<PlayState, Partial<Record<PlayEvent, PlayState>>> = {
    [PlayState.IDLE]: {
        [PlayEvent.PLAY]: PlayState.LOADING,
        [PlayEvent.NEXT]: PlayState.LOADING,
    },
    [PlayState.LOADING]: {
        [PlayEvent.READY]: PlayState.PLAYING,
        [PlayEvent.PAUSE]: PlayState.PAUSED,
        [PlayEvent.ERROR]: PlayState.ERROR,
        [PlayEvent.NEXT]: PlayState.LOADING,
        [PlayEvent.RESET]: PlayState.IDLE,
    },
    [PlayState.PLAYING]: {
        [PlayEvent.STALL]: PlayState.BUFFERING,
        [PlayEvent.PAUSE]: PlayState.PAUSED,
        [PlayEvent.ERROR]: PlayState.ERROR,
        [PlayEvent.NEXT]: PlayState.SKIPPING,
        [PlayEvent.RESET]: PlayState.IDLE,
    },
    [PlayState.BUFFERING]: {
        [PlayEvent.READY]: PlayState.PLAYING,
        [PlayEvent.ERROR]: PlayState.ERROR,
        [PlayEvent.PAUSE]: PlayState.PAUSED,
        [PlayEvent.NEXT]: PlayState.SKIPPING,
        [PlayEvent.RESET]: PlayState.IDLE,
    },
    [PlayState.PAUSED]: {
        [PlayEvent.PLAY]: PlayState.LOADING,
        [PlayEvent.NEXT]: PlayState.SKIPPING,
        [PlayEvent.RESET]: PlayState.IDLE,
    },
    [PlayState.ERROR]: {
        [PlayEvent.NEXT]: PlayState.SKIPPING,
        [PlayEvent.PLAY]: PlayState.LOADING,
        [PlayEvent.RESET]: PlayState.IDLE,
    },
    [PlayState.SKIPPING]: {
        [PlayEvent.PLAY]: PlayState.LOADING,
        [PlayEvent.NEXT]: PlayState.SKIPPING,
        [PlayEvent.RESET]: PlayState.IDLE,
    },
};

class PlayerStateMachine {
    private currentState: PlayState = PlayState.IDLE;
    /** 状态进入时间戳，便于统计"卡在某状态多久" */
    private enteredAt = Date.now();
    /** 转移历史（有界，最近 60 条） */
    private history: { from: PlayState; event: PlayEvent; to: PlayState; t: number }[] = [];

    get state(): PlayState {
        return this.currentState;
    }

    get stableMs(): number {
        return Date.now() - this.enteredAt;
    }

    /**
     * 唯一状态转移入口。返回实际到达的状态。
     * 非法转移：不改变状态，仅记一条 warn，绝不静默失败。
     */
    transition(event: PlayEvent, reason?: string): PlayState {
        const from = this.currentState;
        const to = TRANSITIONS[from]?.[event];
        if (!to) {
            obs.warn("fsm", `非法状态转移被忽略: ${from} --${event}--> ?`, { reason });
            return from;
        }
        // 自环（如 LOADING --NEXT--> LOADING）也记录，但时间不重置语义仍清晰
        this.currentState = to;
        this.enteredAt = Date.now();
        this.history.push({ from, event, to, t: Date.now() });
        if (this.history.length > 60) this.history.shift();
        obs.state(from, to, { event, reason });
        return to;
    }

    /**
     * 业务事件注入：只写入可观测记录，不改变底层状态。
     *
     * 底层状态由 RNTP 的 mirror() 唯一驱动（它才反映播放器真实在做什么）；
     * handlePlayFail / markPlaySuccess 这类业务决策用 note 记录"发生了什么"，
     * 避免用 transition 强行改状态、随后又被 RNTP 事件镜像覆盖导致轨迹失真。
     */
    note(event: PlayEvent, reason?: string) {
        obs.info("player", `业务事件 ${event}`, {
            state: this.currentState,
            reason,
            stableMs: this.stableMs,
        });
    }

    /** 强制设定状态（仅用于从 RNTP 状态镜像初始化，谨慎使用） */
    mirror(state: PlayState, reason?: string) {
        if (state === this.currentState) return;
        const from = this.currentState;
        this.currentState = state;
        this.enteredAt = Date.now();
        obs.state(from, state, { event: "MIRROR", reason });
    }

    snapshot() {
        return this.history.slice();
    }
}

export const playerFSM = new PlayerStateMachine();
export default playerFSM;
