import React, { useEffect } from "react";
import Loading from "@/components/base/loading";
import rpx from "@/utils/rpx";
import { StyleSheet } from "react-native";
import { hideDialog } from "../useDialog";
import Dialog from "./base";
import { useI18N } from "@/core/i18n";
import { useOnMounted } from "@/hooks/useMounted";

interface ILoadingDialogProps<T extends any = any> {
    promise?: Promise<T>;
    task?: () => Promise<T>;
    title: string;
    loadingText?: string;
    onResolve?: (data: T, hideDialog: () => void) => void;
    onReject?: (reason: any, hideDialog: () => void) => void;
    onCancel?: (hideDialog: () => void) => void;
}
export default function LoadingDialog(props: ILoadingDialogProps) {
    const { title, loadingText, onResolve, onReject, promise, task, onCancel } =
        props;
    
    const { t } = useI18N();
    const { onMounted } = useOnMounted();

    // 任务只在弹窗挂载时发起一次；回调通过 onMounted 守卫避免卸载后执行
    useEffect(() => {
        const _promise = promise || task?.();
        _promise
            ?.then(data => {
                // 用户已取消/弹窗已卸载时不再回调，避免取消后仍触发成功逻辑
                if (onMounted()) {
                    onResolve?.(data, hideDialog);
                }
            })
            .catch(e => {
                if (onMounted()) {
                    onReject?.(e, hideDialog);
                }
            });
        // 任务仅挂载时发起一次，promise/task/回调变化不应重复执行
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <Dialog onDismiss={hideDialog}>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Content style={style.content}>
                <Loading text={loadingText || t("common.loading")} />
            </Dialog.Content>
            <Dialog.Actions
                actions={[
                    {
                        title: t("common.cancel"),
                        onPress() {
                            // 未传 onCancel 时也要能关闭，避免"取消"成为死按钮
                            if (onCancel) {
                                onCancel(hideDialog);
                            } else {
                                hideDialog();
                            }
                        },
                    },
                ]}
            />
        </Dialog>
    );
}

const style = StyleSheet.create({
    content: {
        height: rpx(280),
    },
    cancelBtn: {
        marginRight: rpx(12),
        marginBottom: rpx(4),
    },
});
