import React, { useState } from "react";
import { SourceExpandButton } from "@/components/base/collapsibleSourceTab";
import TopListBody from "./components/topListBody";
import MusicBar from "@/components/musicBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import globalStyle from "@/constants/globalStyle";
import HorizontalSafeAreaView from "@/components/base/horizontalSafeAreaView.tsx";
import AppBar from "@/components/base/appBar";
import { useI18N } from "@/core/i18n";
import ConceptBackground from "@/components/base/conceptBackground";

export default function TopList() {
    const { t } = useI18N();
    // 音源列表默认折叠；标题栏右侧箭头控制展开/收起
    const [sourceExpanded, setSourceExpanded] = useState(false);

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <AppBar
                withStatusBar
                actionComponent={
                    <SourceExpandButton
                        expanded={sourceExpanded}
                        onPress={() => setSourceExpanded(v => !v)}
                    />
                }>
                {t("topList.title")}
            </AppBar>
            <HorizontalSafeAreaView style={globalStyle.flex1}>
                <TopListBody
                    expanded={sourceExpanded}
                    onExpandedChange={setSourceExpanded}
                />
            </HorizontalSafeAreaView>
            <MusicBar />
        </VerticalSafeAreaView>
    );
}
