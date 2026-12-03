import React, { useMemo } from "react";
import { NavigationContainer, NavigationState } from "@react-navigation/native";
import { useSetAtom } from "jotai";
import {
    currentRouteAtom,
    navigationRef,
} from "@/core/router";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import bootstrap from "./bootstrap/bootstrap";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Dialogs from "@/components/dialogs";
import Panels from "@/components/panels";
import PageBackground from "@/components/base/pageBackground";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Debug from "@/components/debug";
import { PortalHost } from "@/components/base/portal";
import globalStyle from "@/constants/globalStyle";
import Theme from "@/core/theme";
import { BootstrapComponent } from "./bootstrap/BootstrapComponent";
import { ToastBaseComponent } from "@/components/base/toast";
import { StatusBar } from "react-native";
import { ReduceMotion, ReducedMotionConfig } from "react-native-reanimated";
import { routes } from "@/core/router/routes.tsx";
import ErrorBoundary from "@/components/errorBoundary";
import DesktopShell from "@/components/desktopShell";
import { useDesktopShell } from "@/hooks/useOrientation";

/**
 * 字体颜色
 */

StatusBar.setBackgroundColor("transparent");
StatusBar.setTranslucent(true);

bootstrap();
const Stack = createNativeStackNavigator<any>();

/**
 * 从根导航 state 里取出当前焦点路由名。
 *
 * 只取栈顶层：本项目所有页面（含侧栏目标页、播放页、歌词页）都直接注册在
 * 同一个 NativeStack 里，没有嵌套 navigator。旧实现向下钻取子 navigator，
 * 在转场中间态可能读到瞬时叶子路由，导致 currentRouteAtom 抖动，进而
 * 让 DesktopShell 误判沉浸态、整棵外壳重渲染（用户感知为「整页跳一下」）。
 */
function getFocusedRouteName(state: NavigationState | undefined): string {
    if (!state) return "home";
    return state.routes[state.index]?.name ?? "home";
}

export default function Pages() {
    const theme = Theme.useTheme();
    const setCurrentRoute = useSetAtom(currentRouteAtom);
    const desktop = useDesktopShell();

    // 桌面/宽屏：左侧常驻导航下切页面应当是「瞬时替换」，没有任何整页滑动。
    // 竖屏手机才保留 slide_from_right 的原生转场手感。
    // 注意：这里只切动画配置，不重建 Navigator，导航栈与页面状态保持稳定。
    const screenOptions = useMemo(
        () => ({
            headerShown: false,
            animation: desktop ? ("none" as const) : ("slide_from_right" as const),
            animationDuration: desktop ? 0 : 100,
        }),
        [desktop],
    );

    return (
        <ErrorBoundary>
            <BootstrapComponent />
            <ReducedMotionConfig mode={ReduceMotion.Never} />
            <GestureHandlerRootView style={globalStyle.flex1}>
                <SafeAreaProvider>
                    <NavigationContainer
                        ref={navigationRef}
                        theme={theme}
                        onStateChange={state =>
                            setCurrentRoute(getFocusedRouteName(state))
                        }>
                        <PageBackground />
                        {/* 桌面式外框：宽屏时左侧常驻导航 + 右侧内容；
                            竖屏 / 播放页 / 歌词页自动透传，零影响 */}
                        <DesktopShell>
                            <Stack.Navigator
                                initialRouteName={routes[0].path}
                                screenOptions={screenOptions}>
                                {routes.map(route => (
                                    <Stack.Screen
                                        key={route.path}
                                        name={route.path}
                                        component={route.component}
                                    />
                                ))}
                            </Stack.Navigator>
                        </DesktopShell>
                        <Panels />
                        <Dialogs />
                        <Debug />
                        <ToastBaseComponent />
                        <PortalHost />
                    </NavigationContainer>
                </SafeAreaProvider>
            </GestureHandlerRootView>
        </ErrorBoundary>
    );
}
