import { Dimensions, ScaledSize } from "react-native";

/**
 * 响应式尺寸工具（FreeTune Community 改造）
 *
 * 【改造说明】原实现把 windowWidth/windowHeight/minWindowEdge 在模块加载时
 * 算成常量，折叠屏展开/分屏/旋转后不会重算，是全项目尺寸的“定时炸弹”。
 * 本实现保留 rpx/vh/vw/vmin/vmax/sh/sw 全部 API 签名不变（全项目零改动），
 * 改为每次调用都读取模块级的最新窗口尺寸，并通过订阅 Dimensions 变化事件
 * 保持最新值。这样折叠/分屏/旋转后，任何重渲染的组件都会拿到新尺寸。
 *
 * 【设计基准】设计稿宽度 750；以“窗口较短边”为基准缩放（沿用上游设计语义），
 * 避免阔直板/折叠展开后元素被过度放大。
 */

/** 设计稿基准宽度 */
export const DESIGN_WIDTH = 750;

/** 当前窗口尺寸缓存（随 Dimensions 变化实时更新） */
let currentWindow: ScaledSize = Dimensions.get("window");
let currentScreen: ScaledSize = Dimensions.get("screen");

/** 监听窗口尺寸变化，保持缓存最新。模块级订阅，整个 App 生命周期有效。 */
const dimensionSubscription = Dimensions.addEventListener("change", ({ window, screen }) => {
    currentWindow = window;
    currentScreen = screen;
});

/** 供极端场景（如热更新/HMR）清理监听，正常无需调用 */
export function removeDimensionSubscription() {
    dimensionSubscription?.remove?.();
}

/** 读取最新窗口尺寸 */
export function getWindowSize() {
    return currentWindow;
}

/** 读取最新屏幕尺寸 */
export function getScreenSize() {
    return currentScreen;
}

/** 当前窗口较短边（随尺寸变化更新） */
export function getMinWindowEdge() {
    return Math.min(currentWindow.height, currentWindow.width);
}

/** 当前窗口较长边（随尺寸变化更新） */
export function getMaxWindowEdge() {
    return Math.max(currentWindow.height, currentWindow.width);
}

/**
 * rpx：以 750 设计稿、窗口较短边为基准的响应式缩放。
 * 用法与上游完全一致：rpx(20)
 */
export default function rpx(value: number) {
    return (value / DESIGN_WIDTH) * getMinWindowEdge();
}

/** 视口高度百分比 */
export function vh(pct: number) {
    return (pct / 100) * currentWindow.height;
}

/** 视口宽度百分比 */
export function vw(pct: number) {
    return (pct / 100) * currentWindow.width;
}

/** 视口较短边百分比 */
export function vmin(pct: number) {
    return (pct / 100) * getMinWindowEdge();
}

/** 视口较长边百分比 */
export function vmax(pct: number) {
    return (pct / 100) * getMaxWindowEdge();
}

/** 屏幕高度百分比（含状态栏等区域） */
export function sh(pct: number) {
    return (pct / 100) * currentScreen.height;
}

/** 屏幕宽度百分比（含状态栏等区域） */
export function sw(pct: number) {
    return (pct / 100) * currentScreen.width;
}
