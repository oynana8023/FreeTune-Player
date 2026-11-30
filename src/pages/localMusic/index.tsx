import React from "react";
import MainPage from "./mainPage";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import globalStyle from "@/constants/globalStyle";
import ConceptBackground from "@/components/base/conceptBackground";

export default function LocalMusic() {
    return (
        <VerticalSafeAreaView style={globalStyle.fwflex1}>
            <ConceptBackground ratio={0.3} />
            <MainPage />
        </VerticalSafeAreaView>
    );
}
