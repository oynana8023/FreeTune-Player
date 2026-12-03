import React from "react";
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

/**
 * 字体颜色
 */

StatusBar.setBackgroundColor("transparent");
StatusBar.setTranslucent(true);

bootstrap();
const Stack = createNativeStackNavigator<any>();

/** 从根导航 state 里取出当前焦点路由名（兼容嵌套 navigator） */
function getFocusedRouteName(state: NavigationState | undefined): string {
    if (!state) return "home";
    let route: NavigationState["routes"][number] | undefined =
        state.routes[state.index];
    // 焦点可能落在嵌套 navigator 内，向下钻取 until 找到叶子路由
    while (route && route.state && "routes" in route.state) {
        const nested = route.state as NavigationState;
        route = nested.routes[nested.index];
    }
    return route?.name ?? "home";
}

export default function Pages() {
    const theme = Theme.useTheme();
    const setCurrentRoute = useSetAtom(currentRouteAtom);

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
                                screenOptions={{
                                    headerShown: false,
                                    animation: "slide_from_right",
                                    animationDuration: 100,
                                }}>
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
