/**
 * 集中恢复器（v1.0.4.0 / P3）
 *
 * 职责：把「播放失败后怎么办」的策略从 TrackPlayer 类中抽出来，集中管理：
 *  - 错误分类：起播即失败（坏链/403/非法协议） vs 中途断流（合法源过期）
 *  - 指数退避：连续失败时拉长切歌间隔，抑制请求风暴与通知抖动
 *  - 失败歌去重：本轮失败过的歌集合，自动切歌时跳过，避免坏链绕回
 *  - 熔断上限：连续失败 N 首后停下，交还用户控制
 *
 * 这是与具体音源无关的通用策略，对齐上游 MusicFree v1.0.0 的
 * failedTracks / retried / 指数退避设计。
 */
export enum FailKind {
    /** 起播即失败：坏链/403/非法协议/空源 —— 不值得续播，直接换源或跳过 */
    STARTUP = "STARTUP",
    /** 中途断流：合法源在 position>3 后过期 —— 值得重解析续播当前歌 */
    MIDSTREAM = "MIDSTREAM",
    /** 未知错误：保守处理，走跳过 */
    UNKNOWN = "UNKNOWN",
}

/** 根据起播进度判定失败类型 */
export function classifyFail(positionSec: number): FailKind {
    return positionSec > 3 ? FailKind.MIDSTREAM : FailKind.STARTUP;
}

/** 指数退避：500 → 1000 → 2000 → 4000ms 封顶 */
export function backoffMs(consecutiveFailCount: number): number {
    const n = Math.max(1, consecutiveFailCount);
    return Math.min(500 * Math.pow(2, n - 1), 4000);
}

/**
 * 失败歌去重集合（本轮有效，随队列/成功播放重置）
 * key = sourceCacheKey(platform|id|title)
 */
class FailedTrackSet {
    private keys = new Set<string>();

    add(key: string) {
        this.keys.add(key);
    }

    has(key: string): boolean {
        return this.keys.has(key);
    }

    delete(key: string) {
        this.keys.delete(key);
    }

    clear() {
        this.keys.clear();
    }

    get size() {
        return this.keys.size;
    }
}

/** 连续失败熔断器（与重试节流合一的唯一事实来源） */
class FailCircuit {
    private count = 0;
    /** 连续失败达到该值即熔断停下，交由用户手动控制 */
    private readonly limit = 2;

    get value() {
        return this.count;
    }

    get tripped(): boolean {
        return this.count >= this.limit;
    }

    /** 记一次失败（仅累加计数，是否熔断由 tripped 判断） */
    increment(): number {
        this.count += 1;
        return this.count;
    }

    /** 读取当前连败数（供指数退避 backoffMs 使用） */
    get consecutive(): number {
        return this.count;
    }

    /** 熔断触发后归零，准备下一轮 */
    reset(): void {
        this.count = 0;
    }
}

export const failedTracks = new FailedTrackSet();
export const failCircuit = new FailCircuit();
