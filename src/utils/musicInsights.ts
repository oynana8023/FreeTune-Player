/**
 * 音乐洞察（ musicTimeline 的"趣味数据"引擎）
 *
 * 全部基于本地 IPlayStatsData 计算，不联网、不上传。
 * 目标：把冰冷的统计数字变成"有反馈、有趣、想继续用"的体验——
 * - 听歌人格：根据行为给出一个有画面感的称号 + 描述
 * - 成就徽章：可解锁收集，点亮有成就感
 * - 趣味发现：最高产时段、单曲循环王、口味稳定度、听歌仪式感等
 * - 连续打卡：连续听歌天数，激励持续使用
 * - 周趋势：最近 7 天柱状数据
 * - 一段可分享的"听歌名片"文案
 */
import {
    IPlayStatsData,
    IDayStat,
    localDateKey,
} from "@/core/playStats";
import { extractGenres } from "@/utils/tasteProfile";

export interface IPersona {
    /** 称号 */
    title: string;
    /** 一句话描述 */
    desc: string;
    /** 代表 emoji（用文字图标，避免依赖图标集） */
    emoji: string;
}

export interface IBadge {
    id: string;
    name: string;
    desc: string;
    emoji: string;
    unlocked: boolean;
    /** 解锁进度 0~1，用于未解锁时展示 */
    progress: number;
}

export interface IInsight {
    id: string;
    emoji: string;
    /** 与暖阳 UI 一致的线性图标名（趣事行优先用线性图标，emoji 仅作人格卡兜底） */
    icon: string;
    title: string;
    value: string;
    desc: string;
}

export interface IWeekDay {
    date: string;
    label: string;
    minutes: number;
    playCount: number;
}

const WEEK_LABELS = ["日", "一", "二", "三", "四", "五", "六"];

function minutesOf(ms: number): number {
    return Math.floor(ms / 60000);
}

/** 连续听歌天数（含今天；今天没听则从昨天往前算） */
export function computeStreak(dailyStats: Record<string, IDayStat>): number {
    const activeDays = Object.keys(dailyStats).filter(
        key =>
            dailyStats[key] &&
            (dailyStats[key].playCount > 0 || dailyStats[key].listenMs > 0),
    );
    if (!activeDays.length) return 0;

    const daySet = new Set(activeDays);
    const DAY = 24 * 60 * 60 * 1000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 若今天没记录，从昨天开始算（今天还没听不应打断昨天的连续）
    let cursor = new Date(today);
    if (!daySet.has(localDateKey(today.getTime()))) {
        cursor = new Date(today.getTime() - DAY);
    }

    let streak = 0;
    while (daySet.has(localDateKey(cursor.getTime()))) {
        streak += 1;
        cursor = new Date(cursor.getTime() - DAY);
    }
    return streak;
}

/** 最近 N 天趋势 */
export function computeWeekTrend(
    dailyStats: Record<string, IDayStat>,
    days = 7,
): IWeekDay[] {
    const result: IWeekDay[] = [];
    const DAY = 24 * 60 * 60 * 1000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(today.getTime() - i * DAY);
        const key = localDateKey(d.getTime());
        const stat = dailyStats[key];
        result.push({
            date: key,
            label: WEEK_LABELS[d.getDay()],
            minutes: stat ? minutesOf(stat.listenMs) : 0,
            playCount: stat?.playCount ?? 0,
        });
    }
    return result;
}

/** 听歌人格：综合时长、时段偏好、重复度给出称号 */
export function computePersona(stats: IPlayStatsData): IPersona {
    const { totalListenMs, totalPlayCount, entries, hourCounts } = stats;
    const minutes = minutesOf(totalListenMs);

    // 数据太少给"初来乍到"型
    if (totalPlayCount < 3 || minutes < 10) {
        return {
            title: "音乐探索者",
            desc: "刚刚启程，每一次播放都是新大陆的发现。继续听，慢慢认识自己。",
            emoji: "🌱",
        };
    }

    // 时段偏好
    const night = hourCounts.slice(0, 6).reduce((a, b) => a + b, 0);
    const lateNight = hourCounts.slice(22, 24).reduce((a, b) => a + b, 0);
    const morning = hourCounts.slice(6, 12).reduce((a, b) => a + b, 0);
    const maxHour = hourCounts.indexOf(Math.max(...hourCounts));

    // 单曲重复度：最高播放次数 / 总次数
    const topPlay = entries.length ? Math.max(...entries.map(e => e.playCount)) : 0;
    const repeatRatio = totalPlayCount ? topPlay / totalPlayCount : 0;

    if (night + lateNight > totalPlayCount * 0.35) {
        return {
            title: "深夜思考者",
            desc: `你在 ${maxHour} 点听歌最多。夜深人静时，音乐是你最忠实的听众。`,
            emoji: "🌙",
        };
    }
    if (repeatRatio > 0.3) {
        const top = entries[0];
        return {
            title: "单曲循环家",
            desc: `「${top?.title ?? "那一首"}」被你循环了 ${topPlay} 次。认定一首就听到底，是纯粹的浪漫。`,
            emoji: "🔁",
        };
    }
    if (morning > totalPlayCount * 0.4) {
        return {
            title: "清晨唤醒师",
            desc: "你是少见的早起听歌人，用旋律为每个清晨开机。",
            emoji: "🌅",
        };
    }
    if (minutes >= 600) {
        return {
            title: "音乐修行者",
            desc: `累计 ${minutes} 分钟的陪伴，音乐早已成为你生活的一部分。`,
            emoji: "🧘",
        };
    }
    if (stats.uniqueTrackCount >= 40) {
        return {
            title: "品味收藏家",
            desc: `听过 ${stats.uniqueTrackCount} 首不同的歌，你的歌单是一座小小的音乐博物馆。`,
            emoji: "🎚️",
        };
    }
    return {
        title: "随性聆听家",
        desc: "你不设限、不挑时段，让音乐自然流过日常。这样的随性，也很动人。",
        emoji: "🎧",
    };
}

/** 成就徽章 */
export function computeBadges(stats: IPlayStatsData): IBadge[] {
    const minutes = minutesOf(stats.totalListenMs);
    const streak = computeStreak(stats.dailyStats);
    const uniqueSongs = stats.uniqueTrackCount;
    const topPlay = stats.entries.length
        ? Math.max(...stats.entries.map(e => e.playCount))
        : 0;
    const nightPlays = stats.hourCounts.slice(0, 6).reduce((a, b) => a + b, 0);
    const earlyMorningPlays = stats.hourCounts.slice(6, 9).reduce((a, b) => a + b, 0);
    const maxHour = stats.hourCounts.indexOf(Math.max(...stats.hourCounts));
    const genres = extractGenres(stats.entries, 1);

    const badge = (
        id: string,
        name: string,
        desc: string,
        emoji: string,
        condition: boolean,
        progress: number,
    ): IBadge => ({
        id,
        name,
        desc,
        emoji,
        unlocked: condition,
        progress: Math.max(0, Math.min(1, progress)),
    });

    // 难度梯度（v1.0.3.9 上调）：从「随手可得」改为「需要长期陪伴」，
    // 让徽章真正有收集价值；进度按新门槛计算，未解锁也能看到成长。
    return [
        badge("first", "初见", "累计播放满 10 次", "🎵", stats.totalPlayCount >= 10, stats.totalPlayCount / 10),
        badge("hour", "沉浸时刻", "累计收听满 300 分钟", "⏳", minutes >= 300, minutes / 300),
        badge("tenhour", "长情相伴", "累计收听满 1800 分钟", "💞", minutes >= 1800, minutes / 1800),
        badge("collector", "集曲达人", "听过 200 首不同的歌", "📚", uniqueSongs >= 200, uniqueSongs / 200),
        badge("loop", "循环之王", "单曲播放满 30 次", "🔁", topPlay >= 30, topPlay / 30),
        badge("streak7", "月度之约", "连续 30 天听歌", "🔥", streak >= 30, streak / 30),
        badge("nightowl", "夜猫子", "凌晨听歌满 50 次", "🦉", nightPlays >= 50, nightPlays / 50),
        badge("earlybird", "早起鸟", "早间 6-8 点听歌满 30 次", "🐦", earlyMorningPlays >= 30, Math.min(1, earlyMorningPlays / 30)),
        badge("taste", "风格养成", "形成 3 个音乐风格偏好", "🎨", genres.length >= 3, genres.length / 3),
        badge("hundred", "千曲历练", "播放满 1000 次", "🏅", stats.totalPlayCount >= 1000, stats.totalPlayCount / 1000),
    ];
}

/** 趣味发现（把数据变成有画面感的结论） */
export function computeInsights(stats: IPlayStatsData): IInsight[] {
    const result: IInsight[] = [];
    const { totalPlayCount, totalListenMs, entries, hourCounts, dailyStats } = stats;
    if (totalPlayCount === 0) return result;

    const minutes = minutesOf(totalListenMs);
    const maxHour = hourCounts.indexOf(Math.max(...hourCounts));
    const top = entries[0];
    const longest = [...entries].sort((a, b) => b.listenMs - a.listenMs)[0];
    const streak = computeStreak(dailyStats);
    const activeDays = Object.keys(dailyStats).filter(
        k => dailyStats[k].playCount > 0 || dailyStats[k].listenMs > 0,
    ).length;
    const avgPerPlay = totalPlayCount ? Math.round(minutes / totalPlayCount) : 0;

    let hourLabel = `${maxHour} 点`;
    if (maxHour < 6) hourLabel = "凌晨";
    else if (maxHour < 12) hourLabel = "上午";
    else if (maxHour < 14) hourLabel = "午间";
    else if (maxHour < 18) hourLabel = "下午";
    else hourLabel = "夜晚";

    result.push({
        id: "peak",
        emoji: "🕰️",
        icon: "clock-outline",
        title: "黄金听歌时段",
        value: hourLabel,
        desc: `${hourCounts[maxHour]} 次播放都发生在这里`,
    });

    if (top) {
        result.push({
            id: "loop",
            emoji: "🔁",
            icon: "repeat-song",
            title: "你的循环之王",
            value: top.title,
            desc: `被播放了 ${top.playCount} 次，是真爱没错了`,
        });
    }

    if (longest && longest.listenMs > 0) {
        result.push({
            id: "longest",
            emoji: "⏱️",
            icon: "heart-outline",
            title: "陪伴最久的一首",
            value: longest.title,
            desc: `累计听了 ${minutesOf(longest.listenMs)} 分钟`,
        });
    }

    result.push({
        id: "streak",
        emoji: "🔥",
        icon: "fire-outline",
        title: "最长连续记录",
        value: `${streak} 天`,
        desc: streak >= 30 ? "三十日之约，你做到了" : `连续听满 30 天可点亮「月度之约」徽章`,
    });

    result.push({
        id: "avg",
        emoji: "🎼",
        icon: "musical-note",
        title: "单次专注时长",
        value: `${avgPerPlay} 分钟`,
        desc: "每次按下播放，你平均听这么久",
    });

    if (activeDays > 0) {
        result.push({
            id: "days",
            emoji: "📅",
            icon: "circle-stack",
            title: "音乐陪伴日",
            value: `${activeDays} 天`,
            desc: "有音乐走过的日子，都算数",
        });
    }

    return result;
}

/** 生成一段可分享的"听歌名片"文案 */
export function generateShareCaption(stats: IPlayStatsData): string {
    const persona = computePersona(stats);
    const minutes = minutesOf(stats.totalListenMs);
    const top = stats.entries[0];
    const parts = [
        `我是「${persona.title}」${persona.emoji}`,
        `已聆听 ${minutes} 分钟、${stats.totalPlayCount} 次播放`,
    ];
    if (top) parts.push(`最爱的单曲是《${top.title}》`);
    parts.push("—— 我的音乐时光机");
    return parts.join("\n");
}
