import { RequestStateCode } from "@/constants/commonConst";
import PluginManager from "@/core/pluginManager";
import { resetMediaItem } from "@/utils/mediaUtils";
import { withTimeout } from "@/utils/asyncUtils";
import { useCallback, useEffect, useRef, useState } from "react";

export default function (pluginHash: string, tag: ICommon.IUnique) {
    const [sheets, setSheets] = useState<IMusic.IMusicSheetItemBase[]>([]);
    const [requestState, setRequestState] = useState(RequestStateCode.IDLE);
    const currentTagRef = useRef<string>();
    const pageRef = useRef(0);

    const query = useCallback(async () => {
        if (
            (requestState === RequestStateCode.FINISHED ||
                requestState === RequestStateCode.PENDING_FIRST_PAGE ||
                requestState === RequestStateCode.PENDING_REST_PAGE) &&
            currentTagRef.current === tag.id
        ) {
            return;
        }
        try {
            if (currentTagRef.current !== tag.id) {
                setSheets([]);
                pageRef.current = 0;
            }
            pageRef.current++;
            currentTagRef.current = tag.id;
            const plugin = PluginManager.getByHash(pluginHash);
            if (plugin) {
                if (pageRef.current === 1) {
                    setRequestState(RequestStateCode.PENDING_FIRST_PAGE);
                } else {
                    setRequestState(RequestStateCode.PENDING_REST_PAGE);
                }
                const res = await withTimeout(
                    Promise.resolve(
                        plugin.methods?.getRecommendSheetsByTag?.(
                            tag,
                            pageRef.current,
                        ),
                    ),
                    8000,
                    null,
                );
                if (!res) {
                    setRequestState(RequestStateCode.FINISHED);
                    return;
                }

                if (res.isEnd) {
                    setRequestState(RequestStateCode.FINISHED);
                } else {
                    setRequestState(RequestStateCode.PARTLY_DONE);
                }
                if (tag.id === currentTagRef.current) {
                    setSheets(prev => [
                        ...prev,
                        ...res.data!.map(item =>
                            resetMediaItem(item, plugin.instance.platform),
                        ),
                    ]);
                }
            } else {
                setRequestState(RequestStateCode.FINISHED);
                setSheets([]);
            }
        } catch {
            setRequestState(RequestStateCode.ERROR);
        }
    }, [tag, requestState]);

    /** 下拉刷新：重置分页并从头拉取新数据 */
    const refresh = useCallback(async () => {
        pageRef.current = 0;
        currentTagRef.current = undefined;
        setSheets([]);
        setRequestState(RequestStateCode.IDLE);
        const plugin = PluginManager.getByHash(pluginHash);
        if (!plugin) {
            setRequestState(RequestStateCode.FINISHED);
            return;
        }
        try {
            setRequestState(RequestStateCode.PENDING_FIRST_PAGE);
            pageRef.current = 1;
            currentTagRef.current = tag.id;
            const res = await withTimeout(
                Promise.resolve(
                    plugin.methods?.getRecommendSheetsByTag?.(tag, 1),
                ),
                8000,
                null,
            );
            if (!res) {
                setRequestState(RequestStateCode.FINISHED);
                return;
            }
            if (res.isEnd) {
                setRequestState(RequestStateCode.FINISHED);
            } else {
                setRequestState(RequestStateCode.PARTLY_DONE);
            }
            if (tag.id === currentTagRef.current) {
                setSheets(
                    res.data!.map(item =>
                        resetMediaItem(item, plugin.instance.platform),
                    ),
                );
            }
        } catch {
            setRequestState(RequestStateCode.ERROR);
        }
    }, [pluginHash, tag]);

    useEffect(() => {
        query();
    }, [tag]);

    return [query, sheets, requestState, refresh] as const;
}
