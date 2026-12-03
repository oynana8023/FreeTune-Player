import React, { useState } from "react";
import AppBar from "@/components/base/appBar";
import { SourceExpandButton } from "@/components/base/collapsibleSourceTab";
import StatusBar from "@/components/base/statusBar";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import MusicBar from "@/components/musicBar";
import globalStyle from "@/constants/globalStyle";
import { useI18N } from "@/core/i18n";
import Body from "./components/body";
import ConceptBackground from "@/components/base/conceptBackground";

export default function RecommendSheets() {
    const { t } = useI18N();
    // 音源列表默认折叠；标题栏右侧箭头控制展开/收起
    const [sourceExpanded, setSourceExpanded] = useState(false);

    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <StatusBar />
            <AppBar
                actionComponent={
                    <SourceExpandButton
                        expanded={sourceExpanded}
                        onPress={() => setSourceExpanded(v => !v)}
                    />
                }>
                {t("recommendSheet.title")}
            </AppBar>
            <Body
                expanded={sourceExpanded}
                onExpandedChange={setSourceExpanded}
            />
            <MusicBar />
        </VerticalSafeAreaView>
    );
}
