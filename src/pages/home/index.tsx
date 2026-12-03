import React, { useState } from "react";
import { StyleSheet } from "react-native";

import NavBar from "./components/navBar";
import MusicBar from "@/components/musicBar";
import { createDrawerNavigator } from "@react-navigation/drawer";
import HomeDrawer from "./components/drawer";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import HorizontalSafeAreaView from "@/components/base/horizontalSafeAreaView.tsx";
import ConceptBackground from "@/components/base/conceptBackground";
import ConceptTabBar, { TConceptTab } from "@/components/conceptTabBar";
import globalStyle from "@/constants/globalStyle";
import Theme from "@/core/theme";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import HomeBody from "./components/homeBody";
import Mine from "@/pages/mine";
import usePlayTimeTracker from "@/hooks/usePlayTimeTracker";
import { useInDesktopShell } from "@/components/desktopShell";

function Home() {
    const navigate = useNavigate();
    const [tab, setTab] = useState<TConceptTab>("discover");
    const inDesktop = useInDesktopShell();

    // 常驻采集收听时长，「我的」页的听歌时光机依赖它
    usePlayTimeTracker();

    // 桌面模式：底部 TabBar 由左侧常驻导航取代，隐藏；
    // 其余（竖屏 / 横屏播放页）保持原样。
    return (
        <SafeAreaView edges={["top", "bottom"]} style={styles.appWrapper}>
            <ConceptBackground />
            <HomeStatusBar />
            <HorizontalSafeAreaView style={globalStyle.flex1}>
                {tab === "discover" ? (
                    <>
                        <NavBar />
                        {/* 新首页本身具备响应式能力，横屏不再走单独分支 */}
                        <HomeBody />
                    </>
                ) : (
                    <Mine />
                )}
            </HorizontalSafeAreaView>
            {/* 桌面模式：右侧内容区不再放 MusicBar（左侧侧栏已有当前播放卡片，
                避免重复且节省竖向空间）；竖屏保留原播放条。 */}
            {!inDesktop ? <MusicBar /> : null}
            {!inDesktop ? (
                <ConceptTabBar
                    tab={tab}
                    onChange={setTab}
                    onPlayPress={() => navigate(ROUTE_PATH.MUSIC_DETAIL)}
                />
            ) : null}
        </SafeAreaView>
    );
}

function HomeStatusBar() {
    const theme = Theme.useTheme();

    return (
        <StatusBar
            backgroundColor="transparent"
            barStyle={theme.dark ? undefined : "dark-content"}
        />
    );
}

// function Body() {
//     const orientation = useOrientation();
//     return (
//         <ScrollView
//             style={[
//                 styles.appWrapper,
//                 orientation === 'horizontal' ? styles.flexRow : null,
//             ]}>
//             <Operations orientation={orientation} />
//         </ScrollView>
//     );
// }

const LeftDrawer = createDrawerNavigator();
export default function App() {
    return (
        <LeftDrawer.Navigator
            screenOptions={{
                headerShown: false,
                // 菜单按钮在「我的」页右上角，抽屉也从右侧滑出，方向一致
                drawerPosition: "right",
                drawerStyle: {
                    width: "80%",
                },
            }}
            initialRouteName="HOME-MAIN"
            drawerContent={props => <HomeDrawer {...props} />}>
            <LeftDrawer.Screen name="HOME-MAIN" component={Home} />
        </LeftDrawer.Navigator>
    );
}

const styles = StyleSheet.create({
    appWrapper: {
        flexDirection: "column",
        flex: 1,
    },
    flexRow: {
        flexDirection: "row",
    },
});
