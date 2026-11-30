import { useMemo } from "react";
import { useTheme } from "@react-navigation/native";

import useColors from "@/hooks/useColors";

export interface IPlayerForeground {
    /** 主文字 / 主图标 */
    primary: string;
    /** 次级文字 */
    secondary: string;
    /** 弱化文字（未激活歌词、说明） */
    dim: string;
    /** 强调色（当前播放进度、高亮歌词） */
    accent: string;
    /** 与 primary 相反的实心按钮底色 */
    contrast: string;
}

/**
 * 播放页前景色
 *
 * 背景从「黑底模糊」改成「浅色封面模糊 + 白纱」之后，原来写死的
 * `color="white"` 在亮色模式下就是白底白字，直接看不见。
 *
 * 这里统一给出前景色：暗色仍用白色，亮色用近黑的深灰，
 * 播放页所有图标、歌词、进度条都从这里取值，避免再次出现单点写死。
 */
export default function usePlayerForeground(): IPlayerForeground {
    const { dark } = useTheme();
    const colors = useColors();

    return useMemo(() => {
        if (dark) {
            return {
                primary: "#FFFFFF",
                secondary: "rgba(255,255,255,0.72)",
                dim: "rgba(255,255,255,0.42)",
                accent: colors.primary,
                contrast: "#12161A",
            };
        }

        return {
            primary: "#14171A",
            secondary: "rgba(20,23,26,0.66)",
            dim: "rgba(20,23,26,0.38)",
            accent: colors.primary,
            contrast: "#FFFFFF",
        };
    }, [dark, colors]);
}
