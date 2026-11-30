//
//  FTDuoModule.swift
//  FreeTune Community · iPhone Duo 铰链能力桥接（参考实现）
//
//  ⚠️ 重要说明
//  ------------
//  1. 本文件不在 src/ 下，不参与 TypeScript / Metro 构建；
//     它也不会被 Xcode 自动编译，必须按 docs/NATIVE_HINGE_MODULE.md
//     手动「Add Files to Target」后才会生效。
//  2. 这样安排是刻意的：未集成时 App 行为完全不变（JS 侧 useHinge() 恒返回 null），
//     集成后才启用，零构建风险。
//  3. 所用 API（onHingeChange / UIHingeInteraction）来自 Apple 官方
//     「充分利用 iPhone Duo 上的多显示屏和场景」技术讲座（iOS 27+）。
//     具体方法签名请以 Xcode 27.1 的自动补全与头文件为准，本文件为可编译的骨架参考。
//
//  用法（JS 侧）：
//     import { useHinge } from "@/native/duoHinge";
//     const hinge = useHinge();  // null | { status, angle }
//

import Foundation
import UIKit
import React

@objc(FTDuoModule)
public class FTDuoModule: RCTEventEmitter {

    private static let eventName = "FTDuoHingeChange"

    /// 保存当前铰链快照，供 getHinge() 同步返回
    private var latestHinge: [String: Any]?

    /// 铰链交互对象（iOS 27+ 才有），用 Any 承接以保证低版本编译通过
    private var hingeInteraction: Any?

    public override static func requiresMainQueueSetup() -> Bool {
        return true
    }

    public override func supportedEvents() -> [String]! {
        return [FTDuoModule.eventName]
    }

    // MARK: - JS 可调用方法

    /// 当前设备/系统是否具备铰链能力
    @objc(isSupported:rejecter:)
    public func isSupported(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        if #available(iOS 27.0, *) {
            resolve(true)
        } else {
            resolve(false)
        }
    }

    /// 主动查询一次当前铰链状态；无铰链时回调 null
    @objc(getHinge:rejecter:)
    public func getHinge(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        resolve(latestHinge)
    }

    // MARK: - 生命周期

    public override func startObserving() {
        super.startObserving()
        attachHingeInteraction()
    }

    public override func stopObserving() {
        detachHingeInteraction()
        super.stopObserving()
    }

    // MARK: - 铰链监听

    private func attachHingeInteraction() {
        guard #available(iOS 27.0, *) else { return }
        guard hingeInteraction == nil else { return }
        guard let hostView = Self.hostView() else { return }

        // UIHingeInteraction 的闭包参数为 (context, update)
        // update.hinge 为可选：nil 表示当前视图没有可用铰链信息
        let interaction = UIHingeInteraction { [weak self] _, update in
            guard let self = self else { return }
            guard let hinge = update.hinge else {
                self.latestHinge = nil
                self.sendEvent(withName: FTDuoModule.eventName, body: NSNull())
                return
            }

            let status: String
            switch hinge.status {
            case .closed:        status = "closed"
            case .partiallyOpen: status = "partiallyOpen"
            case .fullyOpen:     status = "fullyOpen"
            default:             status = "unknown"
            }

            // UIKit 侧角度为弧度，转为角度值以对齐 SwiftUI 的 Angle.degrees 语义
            let degrees = Double(hinge.angle) * 180.0 / Double.pi

            let payload: [String: Any] = [
                "status": status,
                "angle": degrees,
            ]
            self.latestHinge = payload
            self.sendEvent(withName: FTDuoModule.eventName, body: payload)
        }

        hostView.addInteraction(interaction)
        hingeInteraction = interaction
    }

    private func detachHingeInteraction() {
        guard #available(iOS 27.0, *) else { return }
        if let interaction = hingeInteraction as? UIInteraction,
           let hostView = Self.hostView() {
            hostView.removeInteraction(interaction)
        }
        hingeInteraction = nil
    }

    // MARK: - 宿主视图

    /// 取当前活跃 window scene 的根视图。
    /// 说明：Apple 建议在双屏设备上避免引用 UIScreen.main（语义不明确且将被废弃），
    /// 因此这里从 windowScene 动态获取，而不是通过 UIScreen。
    private static func hostView() -> UIView? {
        let scenes = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
        let keyWindow = scenes
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }
        return keyWindow?.rootViewController?.view
    }
}
