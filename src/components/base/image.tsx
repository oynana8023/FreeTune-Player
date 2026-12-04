import React from "react";
import { Image, ImageProps } from "react-native";
import { sanitizeImageUri } from "@/core/trackPlayer/sourceResolver";

interface IImageProps extends ImageProps {
    uri?: string | null;
    emptySrc?: any;
}
export default function (props: Omit<IImageProps, "source">) {
    const { uri, emptySrc } = props;
    // 防腐：只有通过白名单的合法字符串才拼成 {uri}，其余（含数字/非法协议）降级到占位图
    const safeUri = sanitizeImageUri(uri);
    const source = safeUri ? { uri: safeUri } : emptySrc;
    return <Image {...props} source={source} />;
}
