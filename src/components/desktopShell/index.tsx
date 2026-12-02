import React, { createContext, useContext } from "react";
import { StyleSheet, View } from "react-native";
import { useNavigationState } from "@react-navigation/native";

import DesktopSidebar from "./DesktopSidebar";
import { useDesktopShell } from "@/hooks/useOrientation";
import { ROUTE_PATH } from "@/core/router";

/** 当前是否为桌面式外框布局（供子页面读取，避免各自重复判断） */
const DesktopShellContext = createContext(false);

/** 子组件：读取当前是否处于桌面外壳布局 */
export function useInDesktopShell(): boolean {
    return useContext(DesktopShellContext);
}

/**
 * 沉浸式页面：播放页 / 歌词页。
 * 这些页面自己实现横屏双栏（左封面 + 右歌词），不套左侧导航栏，
 * 避免导航挤压内容——与同类软件横屏播放器行为一致。
 */
const IMMERSIVE_ROUTES = new Set<string>([
    ROUTE_PATH.MUSIC_DETAIL,
    ROUTE_PATH.LYRIC_DETAIL,
]);

interface IProps {
    /** Stack.Navigator 等主内容 */
    children: React.ReactNode;
}

/**
 * 桌面式布局外壳（FreeTune 横屏 / 平板 / 电脑模式）
 *
 * 竖屏 / 小屏：只渲染内容区（侧栏为 null），保持竖屏单栏。
 * 宽屏：左侧常驻 DesktopSidebar + 右侧内容区；
 *       当焦点路由是播放页/歌词页时，隐藏侧栏让内容全屏（页面内部再做双栏）。
 *
 * 【关键】无论竖屏/横屏/播放页，children 永远挂在同一层级、同一父节点下，
 * 只切换 sideBar 是否为 null。这样路由切换/横竖屏切换时 Navigator 不会被
 * 卸载重建，导航栈与页面状态得以保留。
 *
 * 放在 NavigationContainer 内部、Stack.Navigator 外层，因此：
 *   - useNavigationState 能读到当前焦点路由；
 *   - 侧栏与内容共享同一 Navigator，导航项可直接 navigate。
 */
export default function DesktopShell({ children }: IProps) {
    const desktop = useDesktopShell();
    const currentRoute = useNavigationState(state => {
        const route = state.routes[state.index];
        return route?.name ?? "";
    });

    const immersive = IMMERSIVE_ROUTES.has(currentRoute);
    const showSidebar = desktop && !immersive;

    return (
        <DesktopShellContext.Provider value={showSidebar}>
            <View style={styles.root}>
                {showSidebar ? <DesktopSidebar /> : null}
                <View style={styles.content}>{children}</View>
            </View>
        </DesktopShellContext.Provider>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        flexDirection: "row",
    },
    content: {
        flex: 1,
        // 内容区最小保护，避免极窄窗口把内容压没
        minWidth: 0,
    },
});
