import { devLog, errorLog, trace } from "@/utils/log";
import { RequestStateCode } from "@/constants/commonConst";
import { produce } from "immer";
import { getDefaultStore, useAtom, useSetAtom } from "jotai";
import { useCallback, useRef } from "react";
import { PageStatus, pageStatusAtom, searchResultsAtom } from "../store/atoms";
import PluginManager, { Plugin } from "@/core/pluginManager";

/** 单个插件的搜索超时：插件接口挂起时不能让整个 tab 永远停在 PENDING */
const SEARCH_PLUGIN_TIMEOUT_MS = 10_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error("搜索超时"));
        }, ms);
        promise.then(
            value => {
                clearTimeout(timer);
                resolve(value);
            },
            error => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

export default function useSearch() {
    const setPageStatus = useSetAtom(pageStatusAtom);
    const [searchResults, setSearchResults] = useAtom(searchResultsAtom);

    // 当前正在搜索
    const currentQueryRef = useRef<string>("");
    // 新一轮搜索的代际：旧一轮的异步结果回来时直接丢弃，避免覆盖新结果
    const searchSeqRef = useRef<Record<string, number>>({});

    /**
     * query: 搜索词
     * queryPage: 搜索页码
     * type: 搜索类型
     * pluginHash: 搜索条件
     */
    const search = useCallback(
        async function (
            query?: string,
            queryPage?: number,
            type?: ICommon.SupportMediaType,
            pluginHash?: string,
        ) {
            /** 如果没有指定插件，就用所有插件搜索 */

            let plugins: Plugin[] = [];
            if (pluginHash) {
                const tgtPlugin = PluginManager.getByHash(pluginHash);
                tgtPlugin && (plugins = [tgtPlugin]);
            } else {
                plugins = PluginManager.getSearchablePlugins();
            }
            if (plugins.length === 0) {
                setPageStatus(PageStatus.NO_PLUGIN);
                return;
            }
            // 使用选中插件搜素
            plugins.forEach(async plugin => {
                const _platform = plugin.instance.platform;
                const _hash = plugin.hash;
                if (!_platform || !_hash) {
                    // 插件无效，此时直接进入结果页
                    setPageStatus(PageStatus.RESULT);
                    return;
                }

                const searchType =
                    type ?? plugin.instance.defaultSearchType ?? "music";
                // 上一份搜索结果
                const prevPluginResult = searchResults[searchType][plugin.hash];
                /** 上一份搜索还没返回/已经结束 */
                if (
                    (prevPluginResult?.state ===
                        RequestStateCode.PENDING_REST_PAGE ||
                        prevPluginResult?.state ===
                        RequestStateCode.FINISHED) &&
                    undefined === query
                ) {
                    return;
                }

                // 是否是一次新的搜索：
                // 只有「页码为 1 / 首次搜索 / 关键词发生变化」才清空旧结果。
                // 不能把「传了 query」一律当成新搜索，否则列表底部重试
                // （search(query, 当前页)）会把已加载的前几页全部清掉。
                const newSearch =
                    queryPage === 1 ||
                    prevPluginResult?.page === undefined ||
                    (query !== undefined && query !== prevPluginResult?.query);

                // 本次搜索关键词
                currentQueryRef.current = query =
                    query ?? prevPluginResult?.query ?? "";

                /** 搜索的页码（注意括号：?? 的优先级高于三元） */
                const page =
                    queryPage ??
                    (newSearch ? 1 : (prevPluginResult?.page ?? 0) + 1);

                // 每个「tab + 插件」独立代际：本 tab 重搜时只作废自己的旧请求，
                // 不会误伤其它 tab 仍在加载的第一页。
                const seqKey = `${searchType}:${_hash}`;
                if (newSearch) {
                    searchSeqRef.current[seqKey] =
                        (searchSeqRef.current[seqKey] ?? 0) + 1;
                }
                const seq = searchSeqRef.current[seqKey] ?? 0;

                trace("开始搜索", {
                    _platform,
                    query,
                    page,
                    searchType,
                });

                try {
                    setSearchResults(
                        produce(draft => {
                            const prevMediaResult: any = draft[searchType];
                            prevMediaResult[_hash] = {
                                state: newSearch
                                    ? RequestStateCode.PENDING_FIRST_PAGE
                                    : RequestStateCode.PENDING_REST_PAGE,
                                // @ts-ignore
                                data: newSearch
                                    ? []
                                    : prevMediaResult[_hash]?.data ?? [],
                                query: query,
                                page,
                            };
                        }),
                    );
                    // !! jscore的promise有问题，改成hermes就好了，可能和JIT有关，不知道。
                    const result = await withTimeout(
                        Promise.resolve(
                            plugin?.methods?.search?.(
                                query,
                                page,
                                searchType,
                            ),
                        ),
                        SEARCH_PLUGIN_TIMEOUT_MS,
                    );
                    /** 如果搜索结果不是本次结果（换词/刷新） */
                    if (
                        currentQueryRef.current !== query ||
                        seq !== (searchSeqRef.current[seqKey] ?? 0)
                    ) {
                        return;
                    }
                    /** 切换到结果页 */
                    const currentPageStatus =
                        getDefaultStore().get(pageStatusAtom);
                    if (currentPageStatus !== PageStatus.EDITING) {
                        setPageStatus(PageStatus.RESULT);
                    }
                    if (!result) {
                        throw new Error("搜索结果为空");
                    }
                    setSearchResults(
                        produce(draft => {
                            const prevMediaResult = draft[searchType];
                            const prevPluginResult: any = prevMediaResult[
                                _hash
                            ] ?? {
                                data: [],
                            };
                            const currResult = result.data ?? [];

                            prevMediaResult[_hash] = {
                                state:
                                    result?.isEnd === false &&
                                        result?.data?.length
                                        ? RequestStateCode.PARTLY_DONE
                                        : RequestStateCode.FINISHED,
                                query,
                                page,
                                data: newSearch
                                    ? currResult
                                    : (prevPluginResult.data ?? []).concat(
                                        currResult,
                                    ),
                            };
                            return draft;
                        }),
                    );
                } catch (e: any) {
                    // 旧一轮请求的失败不要污染新一轮结果
                    if (
                        currentQueryRef.current !== query ||
                        seq !== (searchSeqRef.current[seqKey] ?? 0)
                    ) {
                        return;
                    }
                    errorLog("搜索失败", e?.message);
                    devLog(
                        "error",
                        "搜索失败",
                        `Plugin: ${plugin.name} Query: ${query} Page: ${page}`,
                        e,
                        e?.message,
                    );
                    const currentPageStatus =
                        getDefaultStore().get(pageStatusAtom);
                    if (currentPageStatus !== PageStatus.EDITING) {
                        setPageStatus(PageStatus.RESULT);
                    }
                    setSearchResults(
                        produce(draft => {
                            const prevMediaResult = draft[searchType];
                            const prevPluginResult = prevMediaResult[_hash] ?? {
                                data: [],
                            };

                            prevPluginResult.state =
                                RequestStateCode.ERROR;
                            return draft;
                        }),
                    );
                }
            });
        },
        [searchResults],
    );

    return search;
}
