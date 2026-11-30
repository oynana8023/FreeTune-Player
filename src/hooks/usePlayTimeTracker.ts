import { useEffect, useRef } from "react";

import PlayStats from "@/core/playStats";
import { useCurrentMusic, useProgress } from "@/core/trackPlayer";

/**
 * 收听时长采集：挂在常驻组件里（见 home/index.tsx）。
 *
 * 原理：每秒取一次播放进度，只有「稳定前进 0.3s ~ 2.5s」才计入时长。
 * 这样拖动进度条（跳变过大）、切歌（进度归零）都不会被误算成收听时长。
 */
export default function usePlayTimeTracker() {
    const progress = useProgress(1000);
    const currentMusic = useCurrentMusic();
    const lastPositionRef = useRef(0);

    // 切歌后进度归零，重置基准，避免出现负增量
    useEffect(() => {
        lastPositionRef.current = 0;
    }, [currentMusic?.id, currentMusic?.platform]);

    useEffect(() => {
        const position = progress?.position ?? 0;
        const delta = position - lastPositionRef.current;
        lastPositionRef.current = position;

        if (delta > 0.3 && delta < 2.5) {
            PlayStats.addListenTime(delta * 1000, currentMusic);
        }
    }, [progress?.position, currentMusic]);
}
