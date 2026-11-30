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
import HomeBodyHorizontal from "./components/homeBodyHorizontal";
import Mine from "@/pages/mine";
import useOrientation from "@/hooks/useOrientation";
import usePlayTimeTracker from "@/hooks/usePlayTimeTracker";

function Home() {
    const orientation = useOrientation();
    const navigate = useNavigate();
    const [tab, setTab] = useState<TConceptTab>("discover");

    // 常驻采集收听时长，「我的」页的听歌时光机依赖它
    usePlayTimeTracker();

    return (
        <SafeAreaView edges={["top", "bottom"]} style={styles.appWrapper}>
            <ConceptBackground />
            <HomeStatusBar />
            <HorizontalSafeAreaView style={globalStyle.flex1}>
                {tab === "discover" ? (
                    <>
                        <NavBar />
                        {orientation === "vertical" ? (
                            <HomeBody />
                        ) : (
                            <HomeBodyHorizontal />
                        )}
                    </>
                ) : (
                    <Mine />
                )}
            </HorizontalSafeAreaView>
            <MusicBar />
            <ConceptTabBar
                tab={tab}
                onChange={setTab}
                onPlayPress={() => navigate(ROUTE_PATH.MUSIC_DETAIL)}
            />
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
