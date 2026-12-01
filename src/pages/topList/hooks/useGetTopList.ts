import { RequestStateCode } from "@/constants/commonConst";
import PluginManager from "@/core/pluginManager";
import { produce } from "immer";
import { useAtom } from "jotai";
import { useCallback } from "react";
import { withTimeout } from "@/utils/asyncUtils";
import { pluginsTopListAtom } from "../store/atoms";

export default function useGetTopList() {
    const [pluginsTopList, setPluginsTopList] = useAtom(pluginsTopListAtom);

    const getTopList = useCallback(
        async (pluginHash: string, force = false) => {
            try {
                // 非强制且有数据/加载中直接返回；force 时忽略缓存重新拉取
                if (
                    !force &&
                    (pluginsTopList[pluginHash]?.data?.length ||
                        pluginsTopList[pluginHash]?.state ===
                            RequestStateCode.PENDING_REST_PAGE)
                ) {
                    return;
                }
                // 获取plugin
                const plugin = PluginManager.getByHash(pluginHash);
                if (!plugin) {
                    return;
                }

                setPluginsTopList(
                    produce(draft => {
                        draft[pluginHash] = {
                            state: RequestStateCode.PENDING_REST_PAGE,
                            data: [],
                        };
                    }),
                );
                const result = await withTimeout(
                    Promise.resolve(plugin?.methods?.getTopLists?.()),
                    8000,
                    [] as Awaited<ReturnType<NonNullable<typeof plugin.methods.getTopLists>>>,
                );
                setPluginsTopList(
                    produce(draft => {
                        draft[pluginHash] = {
                            data: result,
                            state: RequestStateCode.FINISHED,
                        };
                    }),
                );
            } catch {
                setPluginsTopList(
                    produce(draft => {
                        draft[pluginHash].state = RequestStateCode.ERROR;
                    }),
                );
            }
        },
        [pluginsTopList],
    );

    return getTopList;
}
