import React from "react";
import { StyleSheet, View } from "react-native";
import rpx from "@/utils/rpx";
import i18n from "@/core/i18n";
import Text from "@/components/base/appText";

export default function DefaultResults() {
    return (
        <View style={style.wrapper}>
            <Text>{i18n.t("searchPage.comingSoon")}</Text>
        </View>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: rpx(750),
    },
});
