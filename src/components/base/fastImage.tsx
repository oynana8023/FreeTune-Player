import React, { useEffect, useState } from "react";
import { ImageRequireSource } from "react-native";
import FastImage, { FastImageProps } from "react-native-fast-image";
import { sanitizeImageUri } from "@/core/trackPlayer/sourceResolver";

interface IFastImageProps {
    style: FastImageProps["style"];
    defaultSource?: FastImageProps["defaultSource"];
    placeholderSource?: ImageRequireSource;
    source?: FastImageProps["source"] | string;
}
export default function (props: IFastImageProps) {
    const { style, placeholderSource, defaultSource, source } = props ?? {};
    const [isError, setIsError] = useState(false);


    let realSource: FastImageProps["source"];
    if (typeof source === "string") {
        // 防腐：字符串 uri 也要过白名单，挡掉 musicfree:// 等非法协议
        const safeUri = sanitizeImageUri(source);
        realSource = safeUri ? { uri: safeUri } : placeholderSource;
    } else if (source && typeof source === "object") {
        // 已经是 {uri} 对象：校验内部 uri。本次崩溃正是 {uri: number} 形态
        // （ReactImageView.setSource getString("uri") 遇 Double 抛错）
        const uri = (source as any).uri;
        if (typeof uri === "string") {
            const safeUri = sanitizeImageUri(uri);
            realSource = safeUri ? { ...(source as any), uri: safeUri } : placeholderSource;
        } else {
            // uri 是数字/对象等脏值，一律不送进原生层
            realSource = placeholderSource;
        }
    } else if (typeof source === "number") {
        // 合法本地资源 ID（require() 返回值），保留原行为，不误杀
        realSource = source;
    } else {
        realSource = placeholderSource;
    }


    useEffect(() => {
        setIsError(false);
    }, [source]);


    return (
        <FastImage
            style={style}
            source={isError ? placeholderSource : realSource}
            onError={() => {
                setIsError(true);
                console.error("Image load error:", realSource);
            }}
            defaultSource={defaultSource}
        />
    );
}
