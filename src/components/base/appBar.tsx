import React, { ReactNode, useEffect, useState } from "react";
import {
    LayoutRectangle,
    StatusBar as OriginalStatusBar,
    StyleProp,
    StyleSheet,
    TouchableWithoutFeedback,
    View,
    ViewStyle,
} from "react-native";
import rpx from "@/utils/rpx";
import useColors from "@/hooks/useColors";
import StatusBar from "./statusBar";
import color from "color";
import IconButton from "./iconButton";
import globalStyle from "@/constants/globalStyle";
import ThemeText from "./themeText";
import { useNavigation } from "@react-navigation/native";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import Portal from "./portal";
import ListItem from "./listItem";
import { IIconName } from "@/components/base/icon.tsx";
import { useConceptPalette } from "@/constants/conceptTokens";
import { TOP_BAR_HEIGHT, TOP_BAR_ICON_SIZE } from "@/constants/uiTokens";
import { useBreakpoint } from "@/hooks/useOrientation";

interface IAppBarProps {
    titleTextOpacity?: number;
    withStatusBar?: boolean;
    color?: string;
    /** 顶栏背景色（可选）。暖阳页面传 "transparent" 让渐变透上来；不传则用主题 appBar 色 */
    backgroundColor?: string;
    actions?: Array<{
        icon: IIconName;
        onPress?: () => void;
    }>;
    menu?: Array<{
        icon: IIconName;
        title: string;
        show?: boolean;
        onPress?: () => void;
    }>;
    menuWithStatusBar?: boolean;
    children?: string | ReactNode;
    containerStyle?: StyleProp<ViewStyle>;
    contentStyle?: StyleProp<ViewStyle>;
    actionComponent?: ReactNode;
    onBackPress?: () => void;
}

const ANIMATION_EASING: Animated.EasingFunction = Easing.out(Easing.exp);
const ANIMATION_DURATION = 500;

const timingConfig = {
    duration: ANIMATION_DURATION,
    easing: ANIMATION_EASING,
};

export default function AppBar(props: IAppBarProps) {
    const {
        titleTextOpacity = 1,
        withStatusBar,
        color: _color,
        backgroundColor,
        actions = [],
        menu = [],
        menuWithStatusBar = true,
        containerStyle,
        contentStyle,
        children,
        actionComponent,
        onBackPress,
    } = props;

    const colors = useColors();
    const palette = useConceptPalette();
    const navigation = useNavigation();
    // 宽屏（横屏/平板/折叠展开）：rpx 以短边为基准会被放大，顶栏需压缩；竖屏保持原尺寸
    const isWide = useBreakpoint() !== "compact";

    // 暖阳主题：默认顶栏用渐变顶色（与 ConceptBackground 无缝衔接）+ 暖棕文字，
    // 不再用上游那条深灰/纯色 appBar。显式传入 backgroundColor/color 的页面（如设置页）优先。
    const bgColor =
        backgroundColor ?? palette.gradient[0];
    const contentColor = _color ?? palette.text;

    const [showMenu, setShowMenu] = useState(false);
    const [menuIconLayout, setMenuIconLayout] =
        useState<LayoutRectangle | null>(null);
    const scaleRate = useSharedValue(0);

    useEffect(() => {
        if (showMenu) {
            scaleRate.value = withTiming(1, timingConfig);
        } else {
            scaleRate.value = withTiming(0, timingConfig);
        }
    }, [showMenu]);

    const transformStyle = useAnimatedStyle(() => {
        return {
            opacity: scaleRate.value,
        };
    });

    return (
        <>
            {withStatusBar ? <StatusBar backgroundColor={bgColor} /> : null}
            <View
                style={[
                    styles.container,
                    isWide && styles.containerWide,
                    containerStyle,
                    { backgroundColor: bgColor },
                ]}>
                <IconButton
                    name="arrow-left"
                    sizeType="normal"
                    fixedSize={isWide ? TOP_BAR_ICON_SIZE : undefined}
                    color={contentColor}
                    style={globalStyle.notShrink}
                    onPress={
                        onBackPress ||
                        (() => {
                            navigation.goBack();
                        })
                    }
                />
                <View style={[globalStyle.grow, styles.content, contentStyle]}>
                    {typeof children === "string" ? (
                        <ThemeText
                            fontSize={isWide ? "subTitle" : "title"}
                            fontWeight="bold"
                            numberOfLines={1}
                            style={isWide && styles.titleWide}
                            color={
                                titleTextOpacity !== 1
                                    ? color(contentColor)
                                        .alpha(titleTextOpacity)
                                        .toString()
                                    : contentColor
                            }>
                            {children}
                        </ThemeText>
                    ) : (
                        children
                    )}
                </View>
                {actions.map((action, index) => (
                    <IconButton
                        key={index}
                        name={action.icon}
                        sizeType="normal"
                        fixedSize={isWide ? TOP_BAR_ICON_SIZE : undefined}
                        color={contentColor}
                        style={[
                            globalStyle.notShrink,
                            styles.rightButton,
                            isWide && styles.rightButtonWide,
                        ]}
                        onPress={action.onPress}
                    />
                ))}
                {actionComponent ?? null}
                {menu?.length ? (
                    <IconButton
                        name="ellipsis-vertical"
                        sizeType="normal"
                        fixedSize={isWide ? TOP_BAR_ICON_SIZE : undefined}
                        onLayout={evt => {
                            setMenuIconLayout(evt.nativeEvent.layout);
                        }}
                        color={contentColor}
                        style={[
                            globalStyle.notShrink,
                            styles.rightButton,
                            isWide && styles.rightButtonWide,
                        ]}
                        onPress={() => {
                            setShowMenu(true);
                        }}
                    />
                ) : null}
            </View>
            <Portal>
                {showMenu ? (
                    <TouchableWithoutFeedback
                        onPress={() => {
                            setShowMenu(false);
                        }}>
                        <View style={styles.blocker} />
                    </TouchableWithoutFeedback>
                ) : null}
                <>
                    <Animated.View
                        pointerEvents={showMenu ? "auto" : "none"}
                        style={[
                            {
                                borderBottomColor: palette.surface,
                                left:
                                    (menuIconLayout?.x ?? 0) +
                                    (menuIconLayout?.width ?? 0) / 2 -
                                    rpx(10),
                                top:
                                    (menuIconLayout?.y ?? 0) +
                                    (menuIconLayout?.height ?? 0) +
                                    (menuWithStatusBar
                                        ? OriginalStatusBar.currentHeight ?? 0
                                        : 0),
                            },
                            transformStyle,
                            styles.bubbleCorner,
                        ]}
                    />
                    <Animated.View
                        pointerEvents={showMenu ? "auto" : "none"}
                        style={[
                            {
                                backgroundColor: palette.surface,
                                right: rpx(24),
                                top:
                                    (menuIconLayout?.y ?? 0) +
                                    (menuIconLayout?.height ?? 0) +
                                    rpx(20) +
                                    (menuWithStatusBar
                                        ? OriginalStatusBar.currentHeight ?? 0
                                        : 0),
                                shadowColor: colors.shadow,
                            },
                            transformStyle,
                            styles.menu,
                        ]}>
                        {menu.map(it =>
                            it.show !== false ? (
                                <ListItem
                                    key={it.title}
                                    withHorizontalPadding
                                    heightType="small"
                                    onPress={() => {
                                        setShowMenu(false);
                                        // async
                                        setTimeout(() => {
                                            it.onPress?.();
                                        }, 20);
                                    }}>
                                    <ListItem.ListItemIcon icon={it.icon} />
                                    <ListItem.Content title={it.title} />
                                </ListItem>
                            ) : null,
                        )}
                    </Animated.View>
                </>
            </Portal>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        width: "100%",
        zIndex: 10000,
        height: rpx(88),
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(24),
    },
    // 顶部固定条：宽屏（横屏/平板/折叠）永久保持极窄。
    // 高度、图标、字号全部用固定 dp——这是关键：rpx 以短边为基准在横屏下会把
    // 图标/文字放大到 50px+，把顶栏撑高、挤压内容。三者统一后顶栏才真正「极窄」。
    containerWide: {
        height: TOP_BAR_HEIGHT,
        paddingHorizontal: 12,
    },
    content: {
        flexDirection: "row",
        flexBasis: 0,
        alignItems: "center",
        paddingHorizontal: rpx(24),
    },
    titleWide: {
        fontSize: 16,
        lineHeight: 20,
    },
    rightButton: {
        marginLeft: rpx(28),
    },
    rightButtonWide: {
        marginLeft: 10,
    },
    blocker: {
        position: "absolute",
        bottom: 0,
        left: 0,
        width: "100%",
        height: "100%",
        zIndex: 10010,
    },
    bubbleCorner: {
        position: "absolute",
        borderColor: "transparent",
        borderWidth: rpx(10),
        zIndex: 10012,
        transformOrigin: "right top",
        opacity: 0,
    },
    menu: {
        width: rpx(340),
        maxHeight: rpx(600),
        borderRadius: rpx(8),
        zIndex: 10011,
        position: "absolute",
        opacity: 0,
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.23,
        shadowRadius: 2.62,
        elevation: 4,
    },
});
