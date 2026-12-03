import React, { useCallback, useState } from "react";
import rpx from "@/utils/rpx";
import PluginManager from "@/core/pluginManager";
import { TabView } from "react-native-tab-view";
import BoardPanelWrapper from "./boardPanelWrapper";
import NoPlugin from "@/components/base/noPlugin";
import i18n from "@/core/i18n";
import CollapsibleSourceTab from "@/components/base/collapsibleSourceTab";

interface IProps {
    expanded?: boolean;
    onExpandedChange?: (v: boolean) => void;
}

export default function TopListBody({ expanded, onExpandedChange }: IProps) {
    const routes = PluginManager.getSortedPluginsWithAbility("getTopLists").map(_ => ({
        key: _.hash,
        title: _.name,
    }));
    const [index, setIndex] = useState(0);

    const renderScene = useCallback(
        (props: { route: { key: string } }) => (
            <BoardPanelWrapper hash={props?.route?.key} />
        ),
        [],
    );
    if (!routes?.length) {
        return <NoPlugin notSupportType={i18n.t("topList.title")} />;
    }

    return (
        <TabView
            lazy
            navigationState={{
                index,
                routes,
            }}
            renderTabBar={props => (
                <CollapsibleSourceTab
                    routes={props.navigationState.routes}
                    index={props.navigationState.index}
                    jumpTo={props.jumpTo}
                    expanded={expanded}
                    onExpandedChange={onExpandedChange}
                />
            )}
            renderScene={renderScene}
            onIndexChange={setIndex}
            initialLayout={{ width: rpx(750) }}
        />
    );
}
