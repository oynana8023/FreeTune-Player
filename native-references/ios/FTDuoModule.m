//
//  FTDuoModule.m
//  FreeTune Community · iPhone Duo 铰链能力桥接（ObjC 导出层）
//
//  作用：把 Swift 类 FTDuoModule 暴露给 React Native 的 NativeModules。
//  与 FTDuoModule.swift 一同加入 Xcode target 后生效。
//

#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

@interface RCT_EXTERN_MODULE(FTDuoModule, RCTEventEmitter)

RCT_EXTERN_METHOD(isSupported:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(getHinge:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
