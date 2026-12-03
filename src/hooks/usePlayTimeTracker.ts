import { useEffect, useRef } from "react";

import PlayStats from "@/core/playStats";
import { useCurrentMusic, useMusicState } from "@/core/trackPlayer";
import { State } from "react-native-track-player";
import { AppState } from "react-native";

/**
 * 收听时长采集：挂在常驻根组件（BootstrapComponent），保证在任意页面听歌都计入。
 *
 * 【彻底重写·修复"听几首歌只记 1 分钟"】
 * 旧实现靠 useProgress 每秒采样 position 做差分（delta 0.3~2.5s 才计入）。
 * 致命缺陷：锁屏/后台时 JS 定时器被系统节流甚至暂停，采样间隔远超 1s，
 * position 一旦跳变 >2.5s 就整段被丢弃 —— 用户绝大多数时间都在锁屏听歌，
 * 于是几乎全部时长漏记，只剩亮屏时零星几次采样，表现为"听几首只记 1 分钟"。
 *
 * 新实现改为「真实时钟 + 播放状态」驱动：
 * - 只在 State === Playing 时按 wall-clock 累加，暂停/缓冲/切歌一律不计
 * - 用 setInterval 每 1s 提交一段；即使后台被节流，恢复后用真实时间差一次补齐，
 *   不会丢时段（因为算的是 now - lastTick，而非 position 增量）
 * - 单次增量设上限(5min)，避免设备休眠/时钟跳变把挂起时间误算成收听
 * - 切后台/应用失焦/卸载立即结算并 flush 落盘，杜绝防抖窗口内数据丢失
 */
const TICK_MS = 1000;
/**
 * 单次 tick 允许的最大增量。放宽到 30 分钟：
 * 锁屏听歌时后台定时器可能被节流很久，积压的一次 tick 要覆盖整段真实收听；
 * 30 分钟上限仍能挡住设备深度休眠/系统时钟跳变造成的离谱数值。
 */
const MAX_TICK_MS = 30 * 60 * 1000;

export default function usePlayTimeTracker() {
    const state = useMusicState();
    const currentMusic = useCurrentMusic();

    // 当前歌曲的标识，用于切歌时结算上一段并重置计时基准
    const musicKey = currentMusic
        ? `${currentMusic.platform ?? "local"}@${currentMusic.id}`
        : "";

    const playingRef = useRef(false);
    const lastTickRef = useRef(0);
    const musicRef = useRef(currentMusic);
    const musicKeyRef = useRef(musicKey);

    musicRef.current = currentMusic;
    musicKeyRef.current = musicKey;

    /** 结算从 lastTick 到现在的时长；force 时即使未在 playing 也可用 */
    const settle = () => {
        if (!playingRef.current) {
            lastTickRef.current = Date.now();
            return;
        }
        const now = Date.now();
        const delta = now - lastTickRef.current;
        lastTickRef.current = now;
        if (delta > 0 && delta < MAX_TICK_MS) {
            PlayStats.addListenTime(delta, musicRef.current);
        }
    };

    // 播放状态 / 切歌 变化：先结算上一段，再决定是否开启新段
    useEffect(() => {
        const nextPlaying = state === State.Playing && !!currentMusic;
        const musicChanged = musicKeyRef.current !== musicKey;

        // 切歌或由播放转非播放：先把上一段收尾，避免把上首歌的尾段记到新歌
        if (playingRef.current && (musicChanged || !nextPlaying)) {
            settle();
        }

        playingRef.current = nextPlaying;
        lastTickRef.current = Date.now();
        musicRef.current = currentMusic;
        musicKeyRef.current = musicKey;
    }, [state, musicKey, currentMusic]);

    // 心跳：每秒提交一段收听时长
    useEffect(() => {
        const timer = setInterval(() => {
            if (!playingRef.current) {
                lastTickRef.current = Date.now();
                return;
            }
            settle();
        }, TICK_MS);
        return () => clearInterval(timer);
    }, []);

    // 前后台切换：只负责落盘保命，不动计时基准
    useEffect(() => {
        const onAppState = (next: string) => {
            // 切后台时强制落盘（防抖窗口内的数据不丢），但不结算、不重置基准：
            // 锁屏听歌时音乐仍在播放，JS 定时器虽被节流但恢复后会用
            // now - lastTick 一次补齐整段后台时长，若在此重置就会漏记。
            if (next !== "active") {
                PlayStats.flush();
            }
            // 回前台无需处理：积压的 tick 或下一次心跳会自动按真实时钟补齐。
        };
        const subscription = AppState.addEventListener("change", onAppState);
        return () => {
            subscription.remove();
            // 组件真正卸载才做最终结算 + 落盘
            settle();
            PlayStats.flush();
        };
    }, []);

    return null;
}
