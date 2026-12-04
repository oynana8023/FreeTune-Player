import { getCurrentDialog, showDialog } from "@/components/dialogs/useDialog";
import {
    internalFakeSoundKey,
    sortIndexSymbol,
    timeStampSymbol,
} from "@/constants/commonConst";
import { MusicRepeatMode } from "@/constants/repeatModeConst";
import delay from "@/utils/delay";
import getUrlExt from "@/utils/getUrlExt";
import { errorLog, trace } from "@/utils/log";
import playerFSM, { PlayEvent } from "@/core/playerStateMachine";
import { obs } from "@/core/observability";
import { createMediaIndexMap } from "@/utils/mediaIndexMap";
import {
    getLocalPath,
    isSameMediaItem,
} from "@/utils/mediaUtils";
import { isPlayableUrl, sanitizeMediaArtwork, sanitizeSource } from "@/core/trackPlayer/sourceResolver";
import {
    classifyFail,
    backoffMs,
    FailKind,
    failedTracks,
    failCircuit,
} from "@/core/trackPlayer/recovery";
import Network from "@/utils/network";
import PersistStatus from "@/utils/persistStatus";
import { getQualityOrder } from "@/utils/qualities";
import { musicIsPaused } from "@/utils/trackUtils";
import EventEmitter from "eventemitter3";
import { produce } from "immer";
import { atom, getDefaultStore, useAtomValue } from "jotai";
import shuffle from "lodash.shuffle";
import ReactNativeTrackPlayer, {
    Event,
    State,
    Track,
    TrackMetadataBase,
    usePlaybackState,
    useProgress,
} from "react-native-track-player";
import LocalMusicSheet from "../localMusicSheet";
import PlayStats from "../playStats";

import { TrackPlayerEvents } from "@/core.defination/trackPlayer";
import type { IAppConfig } from "@/types/core/config";
import type { IMusicHistory } from "@/types/core/musicHistory";
import { ITrackPlayer } from "@/types/core/trackPlayer/index";
import minDistance from "@/utils/minDistance";
import { IPluginManager } from "@/types/core/pluginManager";
import { ImgAsset } from "@/constants/assetsConst";
import { resolveImportedAssetOrPath } from "@/utils/fileUtils";



const currentMusicAtom = atom<IMusic.IMusicItem | null>(null);
const repeatModeAtom = atom<MusicRepeatMode>(MusicRepeatMode.QUEUE);
const qualityAtom = atom<IMusic.IQualityKey>("standard");
const playListAtom = atom<IMusic.IMusicItem[]>([]);


class TrackPlayer extends EventEmitter<{
    [TrackPlayerEvents.PlayEnd]: () => void;
    [TrackPlayerEvents.CurrentMusicChanged]: (musicItem: IMusic.IMusicItem | null) => void;
    [TrackPlayerEvents.ProgressChanged]: (progress: {
        position: number;
        duration: number;
    }) => void;
}> implements ITrackPlayer {
    // 依赖
    private configService!: IAppConfig;
    private musicHistoryService!: IMusicHistory;
    private pluginManagerService!: IPluginManager;

    // 当前播放的音乐下标
    private currentIndex = -1;
    // 音乐播放器服务是否启动
    private serviceInited = false;
    // 播放队列索引map
    private playListIndexMap = createMediaIndexMap([] as IMusic.IMusicItem[]);

    /**
     * 音源解析缓存：解决「点播放要等一下才出声」。
     * getMediaSource 是一次网络往返，串行 await 常耗时数百毫秒到数秒。
     * 同一首歌短时间（5 分钟）内再次播放直接复用已解析的 URL，跳过网络；
     * 同时用 in-flight Promise 去重，避免并发重复解析同一首歌。
     */
    private sourceCache = new Map<string, {
        source: IPlugin.IMediaSourceResult;
        quality: IMusic.IQualityKey;
        ts: number;
    }>();
    private sourceInflight = new Map<string, Promise<{ source: IPlugin.IMediaSourceResult; quality: IMusic.IQualityKey } | null>>();
    /**
     * 播放失败自动切歌的熔断状态。坏源/无源场景会让 PlaybackError 与 play() 的
     * catch 反复触发，若每次都切下一首就会「一两秒换一首」直到切完整张列表。
     */
    private playFailSkipAt = 0;
    // P3：连续失败计数收敛到 recovery.failCircuit（唯一事实来源），类内不再重复持有
    private handlingPlayFail = false;
    /**
     * 「播放中途停住跳下一首」根治：同一首歌在短时间窗口内的重解析续播时间戳。
     * key = sourceCacheKey，值 = 续播时间戳数组（毫秒）。
     * 用时间窗口而非永久计数：同一失效 url 短时间内反复断流时，超过上限就降级
     * 切歌，避免无限续播；但若续播成功后已正常播放一段时间、url 又过期，则窗口
     * 滑过、允许再次续播（符合"长音频直链中途过期"的真实场景）。
     */
    private midstreamRetryAt = new Map<string, number[]>();
    private static readonly midstreamRetryWindow = 60 * 1000;
    private static readonly maxMidstreamRetry = 2;
    // 【坏链容错 v1.0.3.10 / P3】失败歌去重收敛到 recovery.failedTracks：
    // 自动切歌跳过失败歌，避免坏链绕回死循环；手动点播会清除其标记。
    /**
     * 后台/锁屏快速连续切歌时，多个 play() 并发交错，可能让底层队列停在
     * proposedAudioUrl 占位源上（对应的真实音源解析因 isCurrentMusic 守卫提前
     * return，没人把占位替换成真实源）。占位源无法播放 → PlaybackError，但旧逻辑
     * 把 proposed/fake 的报错一律忽略 → 永久暂停。这里用自愈锁串行补装真实源。
     */
    private healingPlaceholder = false;
    /**
     * 音源缓存 TTL。设为 5 分钟：
     * - 配合「预加载下一首」——当前歌起播时就把下一首的音源解析好写入缓存，
     *   切歌时命中缓存、零网络等待。后台 JS 引擎被冻结时，网络解析无法完成，
     *   这是「后台切歌后永久暂停、切回前台才继续」的根因；预加载把网络解析
     *   提前到当前歌播放期间完成，从根本上消除切歌瞬间的后台网络依赖。
     * - 5 分钟足以覆盖一首歌的播放时长 + 预加载提前量；带签名直链若有有效期，
     *   失效时 PlaybackError 会走 handlePlayFail 重解析（缓存未命中即重新取源）。
     */
    private static sourceCacheTTL = 5 * 60 * 1000;
    private static sourceCacheMax = 200;
    /** 正在预加载/已预加载的歌单 key（避免重复预加载同一首） */
    private prefetchedSourceKeys = new Set<string>();

    private static maxMusicQueueLength = 10000;
    private static halfMaxMusicQueueLength = 5000;
    private static toggleRepeatMapping = {
        [MusicRepeatMode.SHUFFLE]: MusicRepeatMode.SINGLE,
        [MusicRepeatMode.SINGLE]: MusicRepeatMode.QUEUE,
        [MusicRepeatMode.QUEUE]: MusicRepeatMode.SHUFFLE,
    };
    private static fakeAudioUrl = "musicfree://fake-audio";
    private static proposedAudioUrl = "musicfree://proposed-audio";

    constructor() {
        super();
    }

    public get previousMusic() {
        const currentMusic = this.currentMusic;
        if (!currentMusic) {
            return null;
        }

        return this.getPlayListMusicAt(this.currentIndex - 1);
    }

    public get currentMusic() {
        return getDefaultStore().get(currentMusicAtom);
    }

    public get nextMusic() {
        const currentMusic = this.currentMusic;
        if (!currentMusic) {
            return null;
        }

        return this.getPlayListMusicAt(this.currentIndex + 1);
    }

    public get repeatMode() {
        return getDefaultStore().get(repeatModeAtom);
    }

    public get quality() {
        return getDefaultStore().get(qualityAtom);
    }

    public get playList() {
        return getDefaultStore().get(playListAtom);
    }


    injectDependencies(configService: IAppConfig, musicHistoryService: IMusicHistory, pluginManager: IPluginManager): void {
        this.configService = configService;
        this.musicHistoryService = musicHistoryService;
        this.pluginManagerService = pluginManager;
    }


    async setupTrackPlayer() {
        const rate = PersistStatus.get("music.rate");
        const musicQueue = PersistStatus.get("music.playList");
        const repeatMode = PersistStatus.get("music.repeatMode");
        const progress = PersistStatus.get("music.progress");
        const track = PersistStatus.get("music.musicItem");
        // 默认播放质量统一以配置为准（默认 standard），音源恢复走 qualityOrder
        // 降级链，不再用单一残留质量取源，避免高品质不可用时卡住不播放。
        const defaultQuality =
            this.configService.getConfig("basic.defaultPlayQuality") ?? "standard";
        this.setQuality(defaultQuality);

        // 状态恢复
        if (rate) {
            ReactNativeTrackPlayer.setRate(+rate / 100);
        }
        if (repeatMode) {
            getDefaultStore().set(repeatModeAtom, repeatMode as MusicRepeatMode);
        }

        if (musicQueue && Array.isArray(musicQueue)) {
            this.addAll(
                musicQueue,
                undefined,
                repeatMode === MusicRepeatMode.SHUFFLE,
            );
        }

        if (track && this.isInPlayList(track)) {
            if (!this.configService.getConfig("basic.autoPlayWhenAppStart")) {
                track.isInit = true;
            }

            // 异步恢复音源。
            // 关键修复：这里原来只用单一 quality 取源，若上次残留的质量
            // （如 high）对当前歌曲不可用，newSource 为空，track.url 仍是旧的
            // 失效地址 → 用户点开就"加载后暂停"；而切下一首走完整 play() 链路
            // 带质量降级能正常播放，切回来又命中缓存，正好吻合"下一首能播、
            // 切回也能播、就第一首卡住"的现象。改为按 qualityOrder 逐档降级，
            // 与正常播放链路保持一致。
            const plugin = this.pluginManagerService.getByMedia(track);
            const startupQualityOrder = getQualityOrder(
                this.configService.getConfig("basic.defaultPlayQuality") ?? "standard",
                this.configService.getConfig("basic.playQualityOrder") ?? "asc",
            );
            (async () => {
                for (const q of startupQualityOrder) {
                    let newSource: IPlugin.IMediaSourceResult | null = null;
                    try {
                        newSource =
                            (await plugin?.methods?.getMediaSource(track, q)) ?? null;
                    } catch (e) {
                        // 单档失败继续下一档
                    }
                    if (!newSource?.url) {
                        continue;
                    }
                    // 取到可用源，写回并停止降级
                    track.url = newSource.url;
                    track.headers = newSource.headers || track.headers;
                    this.setQuality(q);
                    break;
                }
                if (isSameMediaItem(this.currentMusic, track)) {
                    await this.setTrackSource(track as Track, false);
                    if (progress) {
                        this.seekTo(progress);
                    }
                }
            })().catch(() => {
                // 插件取源失败时保留原始 url，避免产生未处理的 Promise rejection
            });
            this.setCurrentMusic(track);

            if (progress) {
                // 异步
                this.seekTo(progress);
            }
        }

        if (!this.serviceInited) {

            /**
             * 此事件可能会被触发多次（比如直接替换queue） 参考代码：https://github.com/doublesymmetry/KotlinAudio
             */
            ReactNativeTrackPlayer.addEventListener(
                Event.PlaybackActiveTrackChanged,
                async evt => {
                    if (
                        evt.index === 1 &&
                        evt.lastIndex === 0 &&
                        evt.track?.url === TrackPlayer.fakeAudioUrl
                    ) {
                        // 根治「播一半/一大半就跳下一首」：
                        // 队尾 fake 被激活，说明 ExoPlayer 认为上一首"播完了"。
                        // 但带签名直链常在中途过期、或流媒体在末尾提前报结束，
                        // 此时 lastPosition 远小于 duration —— 属于异常提前结束，
                        // 应重解析最新 url 从断点续播当前歌，而不是切下一首。
                        const lastPos = evt.lastPosition ?? 0;
                        const lastDuration = (evt.lastTrack as any)?.duration ?? 0;
                        // 仅当"确实没播完"且进度可信时尝试续播：
                        // - 至少播了 5 秒（排除起播即失败/0 进度的抖动）
                        // - 进度 < 90% 且有有效 duration（排除正常播放结束）
                        const LooksTruncated =
                            lastPos > 5 &&
                            lastDuration > 0 &&
                            lastPos < lastDuration * 0.9;

                        if (LooksTruncated) {
                            const resumed = await this.resumeMidstream(lastPos);
                            if (resumed) {
                                // 已用新 url 从断点续播当前歌，不切歌、不触发 PlayEnd
                                return;
                            }
                            // 续播失败（坏源/超限）→ 落到下面的正常切歌逻辑
                        }

                        trace("队列末尾，播放下一首", {
                            lastPos,
                            lastDuration,
                            truncated: LooksTruncated,
                        });
                        this.emit(TrackPlayerEvents.PlayEnd);
                        if (
                            this.repeatMode ===
                            MusicRepeatMode.SINGLE
                        ) {
                            await this.play(null, true);
                        } else {
                            // 当前生效的歌曲是下一曲的标记
                            await this.skipToNext();
                        }
                    }
                },
            );

            ReactNativeTrackPlayer.addEventListener(
                Event.PlaybackError,
                async e => {
                    errorLog("播放出错", e.message);
                    // P0：底层播放错误是坏链定位的头号证据，无条件写入可观测。
                    // 记录 message/code 与当前曲目 url，线上可直接看到 403/unknown protocol。
                    obs.error("player", "PlaybackError", {
                        message: e.message,
                        code: e.code,
                        url: (await ReactNativeTrackPlayer.getActiveTrack())?.url,
                    });
                    // WARNING: 不稳定，报错的时候有可能track已经变到下一首歌去了
                    const currentTrack =
                        await ReactNativeTrackPlayer.getActiveTrack();
                    if (currentTrack?.isInit) {
                        // HACK: 避免初始失败的情况
                        ReactNativeTrackPlayer.updateMetadataForTrack(0, {
                            ...currentTrack,
                            // @ts-ignore
                            isInit: undefined,
                        });
                        return;
                    }

                    // 【根治后台快速切歌卡死】队列停在占位源（真实源没来得及替换）
                    // 时也会抛 PlaybackError，但旧逻辑把 proposed/fake 一律忽略，
                    // 导致永久暂停。这里单独识别占位源，主动补装真实音源自愈。
                    if (
                        currentTrack?.url === TrackPlayer.proposedAudioUrl &&
                        (await ReactNativeTrackPlayer.getActiveTrackIndex()) === 0
                    ) {
                        trace("占位源未替换，启动补装自愈", { message: e.message });
                        await this.healStuckPlaceholder();
                        return;
                    }

                    if (
                        currentTrack?.url !== TrackPlayer.fakeAudioUrl &&
                        currentTrack?.url !== TrackPlayer.proposedAudioUrl &&
                        (await ReactNativeTrackPlayer.getActiveTrackIndex()) === 0 &&
                        e.message &&
                        e.message !== "android-io-file-not-found"
                    ) {
                        trace("播放出错", {
                            message: e.message,
                            code: e.code,
                        });

                        // 不要在这里重试或递归调用 play()：底层播放器在坏源上
                        // 会连续抛出 PlaybackError，重试只会不断重设队列、放大
                        // 成连锁切歌。统一交给带熔断的 handlePlayFail 处理；
                        // 它内部会先尝试「重解析新 url + 断点续播」，失败才切歌。
                        await this.handlePlayFail(true);
                    }
                },
            );

            this.serviceInited = true;
        }
    }

    /**************** 播放队列 ******************/
    getMusicIndexInPlayList(musicItem?: IMusic.IMusicItem | null) {
        if (!musicItem) {
            return -1;
        }
        return this.playListIndexMap.getIndex(musicItem);
    }

    isInPlayList(musicItem?: IMusic.IMusicItem | null) {
        if (!musicItem) {
            return false;
        }

        return this.playListIndexMap.has(musicItem);
    }

    getPlayListMusicAt(index: number): IMusic.IMusicItem | null {
        const playList = this.playList;
        const len = playList.length;
        if (len === 0) {
            return null;
        }
        return playList[(index + len) % len];
    }

    isPlayListEmpty() {
        return this.playList.length === 0;
    }

    /****** 播放逻辑 *****/
    addAll(
        musicItems: Array<IMusic.IMusicItem>,
        beforeIndex?: number,
        shouldShuffle?: boolean,
    ): void {
        const now = Date.now();
        let newPlayList: IMusic.IMusicItem[] = [];
        let currentPlayList = this.playList;
        musicItems.forEach((item, index) => {
            item[timeStampSymbol] = now;
            item[sortIndexSymbol] = index;
        });

        if (beforeIndex === undefined || beforeIndex < 0) {
            // 1.1. 添加到歌单末尾，并过滤掉已有的歌曲
            newPlayList = currentPlayList.concat(
                musicItems.filter(item => !this.isInPlayList(item)),
            );
        } else {
            // 1.2. 新的播放列表，插入
            const indexMap = createMediaIndexMap(musicItems);
            const beforeDraft = currentPlayList
                .slice(0, beforeIndex)
                .filter(item => !indexMap.has(item));
            const afterDraft = currentPlayList
                .slice(beforeIndex)
                .filter(item => !indexMap.has(item));

            newPlayList = [...beforeDraft, ...musicItems, ...afterDraft];
        }

        // 如果太长了
        if (newPlayList.length > TrackPlayer.maxMusicQueueLength) {
            newPlayList = this.shrinkPlayListToSize(
                newPlayList,
                beforeIndex ?? newPlayList.length - 1,
            );
        }

        // 2. 如果需要随机
        if (shouldShuffle) {
            newPlayList = shuffle(newPlayList);
        }
        // 3. 设置播放列表
        this.setPlayList(newPlayList);
    }

    add(
        musicItem: IMusic.IMusicItem | IMusic.IMusicItem[],
        beforeIndex?: number,
    ): void {
        this.addAll(
            Array.isArray(musicItem) ? musicItem : [musicItem],
            beforeIndex,
        );
    }

    addNext(musicItem: IMusic.IMusicItem | IMusic.IMusicItem[]): void {
        const shouldAutoPlay = this.isPlayListEmpty() || !this.currentMusic;

        this.add(musicItem, this.currentIndex + 1);

        if (shouldAutoPlay) {
            this.play(Array.isArray(musicItem) ? musicItem[0] : musicItem);
        }
    }

    async remove(musicItem: IMusic.IMusicItem): Promise<void> {
        const playList = this.playList;

        let newPlayList: IMusic.IMusicItem[] = [];
        let currentMusic: IMusic.IMusicItem | null = this.currentMusic;
        const targetIndex = this.getMusicIndexInPlayList(musicItem);
        let shouldPlayCurrent: boolean | null = null;
        if (targetIndex === -1) {
            // 1. 这种情况应该是出错了
            return;
        }
        // 2. 移除的是当前项
        if (this.currentIndex === targetIndex) {
            // 2.1 停止播放，移除当前项
            newPlayList = produce(playList, draft => {
                draft.splice(targetIndex, 1);
            });
            // 2.2 设置新的播放列表，并更新当前音乐
            if (newPlayList.length === 0) {
                currentMusic = null;
                shouldPlayCurrent = false;
            } else {
                currentMusic = newPlayList[this.currentIndex % newPlayList.length];
                try {
                    const state = (
                        await ReactNativeTrackPlayer.getPlaybackState()
                    ).state;
                    shouldPlayCurrent = !musicIsPaused(state);
                } catch {
                    shouldPlayCurrent = false;
                }
            }
            this.setCurrentMusic(currentMusic);
        } else {
            // 3. 删除
            newPlayList = produce(playList, draft => {
                draft.splice(targetIndex, 1);
            });
        }

        this.setPlayList(newPlayList);
        if (shouldPlayCurrent === true) {
            await this.play(currentMusic, true);
        } else if (shouldPlayCurrent === false) {
            await ReactNativeTrackPlayer.reset();
        }
    }

    isCurrentMusic(musicItem?: IMusic.IMusicItem | null) {
        return isSameMediaItem(musicItem, this.currentMusic);
    }

    async play(
        musicItem?: IMusic.IMusicItem | null,
        forcePlay?: boolean,
    ): Promise<void> {
        try {
            // 如果不传参，默认是播放当前音乐
            if (!musicItem) {
                musicItem = this.currentMusic;
            }
            if (!musicItem) {
                throw new Error(PlayFailReason.PLAY_LIST_IS_EMPTY);
            }
            // 1. 移动网络禁止播放
            const localPath = getLocalPath(musicItem);
            if (
                Network.isCellular &&
                !this.configService.getConfig("basic.useCelluarNetworkPlay") &&
                !LocalMusicSheet.isLocalMusic(musicItem) &&
                !localPath
            ) {
                await ReactNativeTrackPlayer.reset();
                throw new Error(PlayFailReason.FORBID_CELLUAR_NETWORK_PLAY);
            }

            // 2. 如果是当前正在播放的音频
            if (this.isCurrentMusic(musicItem)) {
                // 获取底层播放器中的track
                const currentTrack = await ReactNativeTrackPlayer.getTrack(0);
                // 2.1 如果当前有源
                if (
                    currentTrack?.url &&
                    isSameMediaItem(
                        musicItem,
                        currentTrack as IMusic.IMusicItem,
                    )
                ) {
                    const currentActiveIndex =
                        await ReactNativeTrackPlayer.getActiveTrackIndex();
                    if (currentActiveIndex !== 0) {
                        await ReactNativeTrackPlayer.skip(0);
                    }
                    if (forcePlay) {
                        // 2.1.1 强制重新开始
                        await this.seekTo(0);
                    }
                    const currentState = (
                        await ReactNativeTrackPlayer.getPlaybackState()
                    ).state;
                    if (currentState === State.Stopped) {
                        await this.setTrackSource(currentTrack);
                    }
                    if (currentState !== State.Playing) {
                        // 2.1.2 恢复播放
                        await ReactNativeTrackPlayer.play();
                    }
                    // 这种情况下，播放队列和当前歌曲都不需要变化
                    return;
                }
                // 2.2 其他情况：重新获取源
            }

            // 3. 如果没有在播放列表中，添加到队尾；同时更新列表状态
            const inPlayList = this.isInPlayList(musicItem);
            if (!inPlayList) {
                this.add(musicItem);
            }

            // 4. 更新列表状态和当前音乐
            this.setCurrentMusic(musicItem);
            // 用户重新点播某首歌（含自动切歌选中的非失败歌）：清除其失败标记，
            // 给它一次全新机会。坏链若仍不可播会再次被总闸/失败处理拦截。
            failedTracks.delete(this.sourceCacheKey(musicItem));
            await ReactNativeTrackPlayer.setQueue([{
                ...musicItem,
                url: TrackPlayer.proposedAudioUrl,
                artwork: resolveImportedAssetOrPath(musicItem.artwork?.trim?.()?.length ? musicItem.artwork : ImgAsset.albumDefault) as unknown as any,
            }, this.getFakeNextTrack()]);

            // 5. 获取音源
            let track: IMusic.IMusicItem;

            // 5.1 通过插件获取音源
            const plugin = this.pluginManagerService.getByName(musicItem.platform);
            // 5.2 获取音质排序
            const qualityOrder = getQualityOrder(
                this.configService.getConfig("basic.defaultPlayQuality") ?? "standard",
                this.configService.getConfig("basic.playQualityOrder") ?? "asc",
            );
            // 5.3 插件返回音源（缓存优先，命中则跳过网络往返，明显加快起播）
            const resolved = await this.resolveMediaSource(musicItem, qualityOrder, plugin);
            let source: IPlugin.IMediaSourceResult | null = resolved?.source ?? null;

            if (!this.isCurrentMusic(musicItem)) {
                return;
            }
            if (!source) {
                // 如果有source
                if (musicItem.source) {
                    for (let quality of qualityOrder) {
                        if (isPlayableUrl(musicItem.source[quality]?.url)) {
                            source = musicItem.source[quality]!;
                            this.setQuality(quality);

                            break;
                        }
                    }
                }
                // 5.4 没有返回源
                if (!source && !musicItem.url) {
                    // 插件失效的情况
                    if (this.configService.getConfig("basic.tryChangeSourceWhenPlayFail")) {
                        // 重试
                        const similarMusic = await this.getSimilarMusic(
                            musicItem,
                            "music",
                            () => !this.isCurrentMusic(musicItem),
                        );

                        if (similarMusic) {
                            const similarMusicPlugin =
                                this.pluginManagerService.getByMedia(similarMusic);

                            for (let quality of qualityOrder) {
                                if (this.isCurrentMusic(musicItem)) {
                                    source =
                                        (await similarMusicPlugin?.methods?.getMediaSource(
                                            similarMusic,
                                            quality,
                                        )) ?? null;
                                    // await 期间可能已切歌，重新确认，避免把旧歌
                                    // 的换源结果写回当前队列/音质
                                    if (!this.isCurrentMusic(musicItem)) {
                                        return;
                                    }
                                    // 5.4.1 获取到真实源（空壳源/占位协议继续降级）
                                    if (isPlayableUrl(source?.url)) {
                                        this.setQuality(quality);
                                        break;
                                    } else {
                                        source = null;
                                    }
                                } else {
                                    // 5.4.2 已经切换到其他歌曲了，
                                    return;
                                }
                            }
                        }

                        if (!source) {
                            throw new Error(PlayFailReason.INVALID_SOURCE);
                        }
                    } else {
                        throw new Error(PlayFailReason.INVALID_SOURCE);
                    }
                } else {
                    source = {
                        url: musicItem.url,
                    };
                    this.setQuality("standard");
                }
            }

            // 6. 特殊类型源
            if (getUrlExt(source.url) === ".m3u8") {
                // @ts-ignore
                source.type = "hls";
            }
            // 7. 合并结果
            track = this.mergeTrackSource(musicItem, source) as IMusic.IMusicItem;

            // 8. 新增历史记录
            this.musicHistoryService.addMusic(musicItem);
            // 8.1 播放统计（「我的」页听歌时光机）
            PlayStats.recordPlay(musicItem);

            trace("获取音源成功", track);
            // 9. 设置音源
            await this.setTrackSource(track as Track);
            this.markPlaySuccess();

            // 9.1 预加载下一首音源（治本：消除后台切歌瞬间的网络依赖）。
            // 当前歌已开始播放，此时用空闲时间把下一首的真实音源解析好写进缓存；
            // 切歌时 resolveMediaSource 命中缓存即可同步返回，无需在后台 JS 里
            // 发起网络请求（后台 JS 被冻结会卡住 await，导致永久暂停）。
            this.prefetchNextSource(musicItem).catch(() => {});

            // 10/11. 补充信息（歌词/封面等）：放到后台执行，不阻塞 play() 返回。
            // 声音已在第 9 步 setTrackSource 内开始播放，这里再慢也不影响起播速度。
            (async () => {
                let info: Partial<IMusic.IMusicItem> | null = null;
                try {
                    info =
                        (await plugin?.methods?.getMusicInfo?.(musicItem)) ?? null;
                    if (
                        (typeof info?.url === "string" && info.url.trim() === "") ||
                        (info?.url && typeof info.url !== "string")
                    ) {
                        delete info.url;
                    }
                } catch { }
                if (info && this.isCurrentMusic(musicItem)) {
                    const mergedTrack = this.mergeTrackSource(track, info);
                    // 再确认一次：避免“检查后瞬间切歌”时把上一首的元数据写到新歌
                    if (!this.isCurrentMusic(musicItem)) {
                        return;
                    }
                    getDefaultStore().set(currentMusicAtom, mergedTrack as IMusic.IMusicItem);
                    try {
                        await ReactNativeTrackPlayer.updateMetadataForTrack(
                            0,
                            mergedTrack as TrackMetadataBase,
                        );
                    } catch (e) {
                        // 元数据更新失败不影响播放，不能产生未捕获的 Promise rejection
                        trace("更新歌曲元数据失败", e);
                    }
                }
            })();
        } catch (e: any) {
            const message = e?.message;
            if (
                message ===
                "The player is not initialized. Call setupPlayer first."
            ) {
                await ReactNativeTrackPlayer.setupPlayer();
                this.play(musicItem, forcePlay);
            } else if (message === PlayFailReason.FORBID_CELLUAR_NETWORK_PLAY) {
                if (getCurrentDialog()?.name !== "SimpleDialog") {
                    showDialog("SimpleDialog", {
                        title: "流量提醒",
                        content:
                            "当前非WIFI环境，侧边栏设置中打开【使用移动网络播放】功能后可继续播放",
                    });
                }
            } else if (message === PlayFailReason.INVALID_SOURCE) {
                trace("音源为空，播放失败");
                // 起播就无源，续播无意义，直接走降级切歌
                await this.handlePlayFail(false);
            } else if (message === PlayFailReason.PLAY_LIST_IS_EMPTY) {
                // 队列是空的，不应该出现这种情况
            } else {
                // 未知异常只记录日志，不自动切歌。这里大多是并发切歌/队列替换
                // 过程中的瞬时错误，切歌会与正常的新 play() 竞争，造成乱跳。
                errorLog("播放失败", e);
            }
        }
    }

    async pause(): Promise<void> {
        await ReactNativeTrackPlayer.pause();
    }

    toggleRepeatMode(): void {
        this.setRepeatMode(TrackPlayer.toggleRepeatMapping[this.repeatMode]);
    }

    // 清空播放队列
    async clearPlayList(): Promise<void> {
        this.setPlayList([]);
        this.setCurrentMusic(null);

        await ReactNativeTrackPlayer.reset();
        PersistStatus.set("music.musicItem", undefined);
        PersistStatus.set("music.progress", 0);
    }

    async skipToNext(): Promise<void> {
        if (this.isPlayListEmpty()) {
            this.setCurrentMusic(null);
            return;
        }

        await this.play(this.getPlayListMusicAt(this.currentIndex + 1), true);
    }

    async skipToPrevious(): Promise<void> {
        if (this.isPlayListEmpty()) {
            this.setCurrentMusic(null);
            return;
        }

        await this.play(
            this.getPlayListMusicAt(this.currentIndex === -1 ? 0 : this.currentIndex - 1),
            true,
        );
    }

    async changeQuality(newQuality: IMusic.IQualityKey): Promise<boolean> {
        // 获取当前的音乐和进度
        if (newQuality === this.quality) {
            return true;
        }

        // 获取当前歌曲
        const musicItem = this.currentMusic;
        if (!musicItem) {
            return false;
        }
        try {
            const progress = await ReactNativeTrackPlayer.getProgress();
            const plugin = this.pluginManagerService.getByMedia(musicItem);
            // 先删旧缓存：即使新音质解析失败，也不能让下一次播放命中旧音质
            this.invalidateSourceCache(musicItem);
            const newSource = await plugin?.methods?.getMediaSource(
                musicItem,
                newQuality,
            );
            if (!newSource?.url) {
                throw new Error(PlayFailReason.INVALID_SOURCE);
            }
            if (this.isCurrentMusic(musicItem)) {
                const playingState = (
                    await ReactNativeTrackPlayer.getPlaybackState()
                ).state;
                // 等待播放状态期间可能已切歌，重新确认后再写回队列/进度
                if (!this.isCurrentMusic(musicItem)) {
                    return false;
                }
                await this.setTrackSource(
                    this.mergeTrackSource(musicItem, newSource) as unknown as Track,
                    !musicIsPaused(playingState),
                );

                await this.seekTo(progress.position ?? 0);
                this.setQuality(newQuality);
                // 关键：换音质后同步刷新音源缓存。
                // 否则 5 分钟内再次播放会命中旧音质的缓存，音质被静默改回去。
                this.putSourceCache(musicItem, newSource, newQuality);
            }
            return true;
        } catch {
            // 修改失败
            return false;
        }
    }

    async playWithReplacePlayList(
        musicItem: IMusic.IMusicItem,
        newPlayList: IMusic.IMusicItem[],
    ): Promise<void> {
        if (newPlayList.length !== 0) {
            const now = Date.now();
            if (newPlayList.length > TrackPlayer.maxMusicQueueLength) {
                newPlayList = this.shrinkPlayListToSize(
                    newPlayList,
                    newPlayList.findIndex(it => isSameMediaItem(it, musicItem)),
                );
            }

            newPlayList.forEach((it, index) => {
                it[timeStampSymbol] = now;
                it[sortIndexSymbol] = index;
            });

            this.setPlayList(
                this.repeatMode === MusicRepeatMode.SHUFFLE
                    ? shuffle(newPlayList)
                    : newPlayList,
            );
            await this.play(musicItem, true);
        }
    }

    async seekTo(progress: number) {
        PersistStatus.set("music.progress", progress);
        return ReactNativeTrackPlayer.seekTo(progress);
    }

    getProgress = ReactNativeTrackPlayer.getProgress;
    getRate = ReactNativeTrackPlayer.getRate;
    setRate = ReactNativeTrackPlayer.setRate;
    reset = ReactNativeTrackPlayer.reset;


    /**************** 辅助函数 -- 设置内部状态 ****************/

    private setCurrentMusic(musicItem?: IMusic.IMusicItem | null) {
        // 设置UI内部状态的musicitem
        if (!musicItem) {
            this.currentIndex = -1;
            getDefaultStore().set(currentMusicAtom, null);
            PersistStatus.set("music.musicItem", undefined);
            PersistStatus.set("music.progress", 0);

            this.emit(TrackPlayerEvents.CurrentMusicChanged, null);
            return;
        }
        if (typeof musicItem.artwork !== "string") {
            musicItem.artwork = ImgAsset.albumDefault;
        }
        this.currentIndex = this.getMusicIndexInPlayList(musicItem);
        getDefaultStore().set(currentMusicAtom, musicItem);

        this.emit(TrackPlayerEvents.CurrentMusicChanged, musicItem);
    }

    private setRepeatMode(mode: MusicRepeatMode) {
        const playList = this.playList;
        let newPlayList: IMusic.IMusicItem[];
        const prevMode = getDefaultStore().get(repeatModeAtom);
        if (
            (prevMode === MusicRepeatMode.SHUFFLE &&
                mode !== MusicRepeatMode.SHUFFLE) ||
            (mode === MusicRepeatMode.SHUFFLE &&
                prevMode !== MusicRepeatMode.SHUFFLE)
        ) {
            if (mode === MusicRepeatMode.SHUFFLE) {
                newPlayList = shuffle(playList);
            } else {
                newPlayList = this.sortByTimestampAndIndex(playList, true);
            }
            this.setPlayList(newPlayList);
        }

        getDefaultStore().set(repeatModeAtom, mode);
        // 更新下一首歌的信息
        ReactNativeTrackPlayer.updateMetadataForTrack(
            1,
            this.getFakeNextTrack(),
        );
        // 记录
        PersistStatus.set("music.repeatMode", mode);
    }

    /** 音源缓存 key：平台 + id + 标题，避免不同平台同 id 串味 */
    private sourceCacheKey(musicItem: IMusic.IMusicItem): string {
        return `${musicItem.platform ?? ""}|${musicItem.id ?? ""}|${musicItem.title ?? ""}`;
    }

    /** 写入音源缓存并做容量裁剪（超出上限时按插入顺序淘汰最旧一条） */
    private putSourceCache(
        musicItem: IMusic.IMusicItem,
        source: IPlugin.IMediaSourceResult,
        quality: IMusic.IQualityKey,
    ) {
        const key = this.sourceCacheKey(musicItem);
        // 先删后写，保证 Map 的插入顺序反映“最近使用”，避免旧条目占位
        this.sourceCache.delete(key);
        this.sourceCache.set(key, { source, quality, ts: Date.now() });
        if (this.sourceCache.size > TrackPlayer.sourceCacheMax) {
            const oldest = this.sourceCache.keys().next().value;
            if (oldest !== undefined) this.sourceCache.delete(oldest);
        }
    }

    /** 主动失效某首歌的音源缓存（换音质、下载完成、移除本地文件后调用） */
    private invalidateSourceCache(musicItem?: IMusic.IMusicItem | null) {
        if (!musicItem) {
            return;
        }
        this.sourceCache.delete(this.sourceCacheKey(musicItem));
    }

    /**
     * 解析音源（缓存优先 + 并发去重）。
     * 命中 5 分钟内的缓存直接返回，省掉一次网络往返 —— 这是「点播放要等一下」
     * 的主要优化；同一首歌并发调用时共享同一个 in-flight Promise，不重复请求。
     */
    /**
     * 预加载下一首音源：在当前歌播放期间，提前把下一首的真实音源解析好写入缓存。
     * 这样切歌时 resolveMediaSource 命中缓存、无需网络往返——后台 JS 引擎被冻结时
     * 仍能瞬间起播，从根本上解决「后台切歌后暂停、切回前台才继续」的问题。
     *
     * 设计要点（避免引入副作用）：
     * - 只解析、写入 sourceCache，不 setQueue / 不改 currentMusic / 不 setQuality，
     *   因此完全不触碰播放状态，不会造成切歌或界面跳动。
     * - resolveMediaSource 内部有 isCurrentMusic 守卫，切歌后会返回 null，
     *   配合 prefetchedSourceKeys 去重，避免重复/串味预加载。
     * - 全程静默，任何失败都不影响当前播放。
     */
    private async prefetchNextSource(currentItem?: IMusic.IMusicItem | null) {
        try {
            if (!currentItem || this.repeatMode === MusicRepeatMode.SINGLE) {
                return;
            }
            const nextItem = this.getPlayListMusicAt(this.currentIndex + 1);
            if (!nextItem || isSameMediaItem(nextItem, currentItem)) {
                return;
            }
            const key = this.sourceCacheKey(nextItem);
            const cached = this.sourceCache.get(key);
            // 已有有效缓存则无需重复解析
            if (cached && Date.now() - cached.ts < TrackPlayer.sourceCacheTTL) {
                return;
            }
            if (this.prefetchedSourceKeys.has(key)) {
                return;
            }
            this.prefetchedSourceKeys.add(key);
            try {
                const plugin = this.pluginManagerService.getByName(nextItem.platform);
                const qualityOrder = getQualityOrder(
                    this.configService.getConfig("basic.defaultPlayQuality") ?? "standard",
                    this.configService.getConfig("basic.playQualityOrder") ?? "asc",
                );
                // resolveMediaSource 依赖 isCurrentMusic 守卫，而 nextItem 此刻并非
                // 当前歌，守卫会直接返回 null。这里临时按缓存键解析：绕过守卫、直接
                // 逐档取源并写缓存，不改动任何全局播放状态。
                for (const quality of qualityOrder) {
                    let source: IPlugin.IMediaSourceResult | null = null;
                    try {
                        source =
                            (await plugin?.methods?.getMediaSource(nextItem, quality)) ?? null;
                    } catch (e) {
                        // 单档失败继续尝试下一档
                    }
                    // 空壳源 / 占位协议（无有效可播 url）不能写进缓存，
                    // 否则切歌命中后直接播放失败（坏链循环）
                    if (isPlayableUrl(source?.url)) {
                        if (!getLocalPath(nextItem)) {
                            this.putSourceCache(nextItem, source!, quality);
                        }
                        break;
                    }
                }
            } finally {
                this.prefetchedSourceKeys.delete(key);
            }
        } catch (e) {
            // 预加载失败完全静默，绝不影响当前播放
        }
    }

    private async resolveMediaSource(
        musicItem: IMusic.IMusicItem,
        qualityOrder: IMusic.IQualityKey[],
        plugin?: any,
    ): Promise<{ source: IPlugin.IMediaSourceResult; quality: IMusic.IQualityKey } | null> {
        const key = this.sourceCacheKey(musicItem);
        const cached = this.sourceCache.get(key);
        if (cached && Date.now() - cached.ts < TrackPlayer.sourceCacheTTL) {
            // 本地文件优先：歌曲可能在缓存有效期内被下载/导入，
            // 此时必须绕过远程缓存，让 getMediaSource 走本地文件分支，
            // 否则会出现「明明已下载，断网却播放失败」。
            if (getLocalPath(musicItem)) {
                this.sourceCache.delete(key);
            } else {
                // 仍是我们正在/刚刚播放的歌，直接复用（同步音质显示）
                this.setQuality(cached.quality);
                return { source: cached.source, quality: cached.quality };
            }
        }

        const inflight = this.sourceInflight.get(key);
        if (inflight) {
            // in-flight 现在承载与函数签名一致的 { source, quality }
            return await inflight;
        }

        const task = (async () => {
            for (const quality of qualityOrder) {
                if (!this.isCurrentMusic(musicItem)) return null;
                let source: IPlugin.IMediaSourceResult | null = null;
                try {
                    source =
                        (await plugin?.methods?.getMediaSource(
                            musicItem,
                            quality,
                        )) ?? null;
                } catch (e) {
                    // 单档音质解析失败不应中断整首歌：继续尝试下一档
                    errorLog("音源解析失败", { quality, error: e });
                }
                // 音源防腐层（P2）：统一判定 + 拦截取证。空壳源/musicfree:// 占位协议
                // 在这里被判为无效，继续降级到下一档质量，绝不带坏链走到播放器。
                source = sanitizeSource(source, {
                    title: musicItem.title,
                    quality,
                    from: "resolveMediaSource",
                });
                if (source) {
                    // await 期间用户可能已切歌：此时不再改写全局音质/缓存，
                    // 直接返回 null，避免旧歌解析结果污染当前播放状态。
                    if (!this.isCurrentMusic(musicItem)) {
                        return null;
                    }
                    this.setQuality(quality);
                    // 本地文件不需要缓存（路径本身就是稳定音源，且下载/删除后状态会变）
                    if (!getLocalPath(musicItem)) {
                        this.putSourceCache(musicItem, source, quality);
                    }
                    // 必须与函数签名一致返回 { source, quality }：调用方读取
                    // resolved?.source。若返回裸 source，resolved.source 为 undefined，
                    // 会被误判成「无效音源」而播放失败。缓存缩短到 30s 后此路径
                    // 成为常态，正是「疯狂切歌/偶尔才播一首」的根因。
                    return { source, quality };
                }
            }
            return null;
        })();
        this.sourceInflight.set(key, task);
        try {
            return await task;
        } finally {
            this.sourceInflight.delete(key);
        }
    }

    private setQuality(quality: IMusic.IQualityKey) {
        getDefaultStore().set(qualityAtom, quality);
        PersistStatus.set("music.quality", quality);
    }

    // 设置音源
    private async setTrackSource(track: Track, autoPlay = true) {
        // 【坏链容错总闸 v1.0.3.10】这是所有真实音源进入 ExoPlayer 的唯一收口点。
        // 音源脚本返回的 musicfree:// 占位协议（无版权/VIP/付费）不是合法音频地址，
        // 塞给播放器会抛 `unknown protocol: musicfree` fatal → 状态被撕扯 → 通知栏抖动。
        // 在这里直接拦下：非法源不入队，交给调用方的失败处理去重解析/跳过。
        // App 自己的占位源(proposed/fake)由 isPlayableUrl 放行，不受影响。
        if (!isPlayableUrl(track?.url)) {
            errorLog("拦截非法音源URL(坏链总闸)", {
                url: track?.url,
                title: (track as IMusic.IMusicItem)?.title,
            });
            throw new Error(PlayFailReason.INVALID_SOURCE);
        }
        const clonedTrack = this.patchMediaArtwork(track);
        if (!clonedTrack) {
            return;
        }
        await ReactNativeTrackPlayer.setQueue([clonedTrack, this.getFakeNextTrack()]);
        PersistStatus.set("music.musicItem", track as IMusic.IMusicItem);
        PersistStatus.set("music.progress", 0);
        if (autoPlay) {
            await ReactNativeTrackPlayer.play();
        }
    }

    /**
     * 设置播放队列
     * @param newPlayList 播放队列
     * @param persist 是否持久化
     */
    private setPlayList(newPlayList: IMusic.IMusicItem[], persist = true) {
        getDefaultStore().set(playListAtom, newPlayList);

        this.playListIndexMap = createMediaIndexMap(newPlayList);

        if (persist) {
            PersistStatus.set("music.playList", newPlayList);
        }

        this.currentIndex = this.getMusicIndexInPlayList(this.currentMusic);
    }


    /**************** 辅助函数 -- 工具方法 ****************/
    private shrinkPlayListToSize = (
        queue: IMusic.IMusicItem[],
        targetIndex = this.currentIndex,
    ) => {
        // 播放列表上限，太多无法缓存状态
        if (queue.length > TrackPlayer.maxMusicQueueLength) {
            if (targetIndex < TrackPlayer.halfMaxMusicQueueLength) {
                queue = queue.slice(0, TrackPlayer.maxMusicQueueLength);
            } else {
                const right = Math.min(
                    queue.length,
                    targetIndex + TrackPlayer.halfMaxMusicQueueLength,
                );
                const left = Math.max(0, right - TrackPlayer.maxMusicQueueLength);
                queue = queue.slice(left, right);
            }
        }
        return queue;
    };

    private mergeTrackSource(
        mediaItem: ICommon.IMediaBase,
        props: Record<string, any> | undefined,
    ) {
        const merged = props
            ? {
                ...mediaItem,
                ...props,
                id: mediaItem.id,
                platform: mediaItem.platform,
            }
            : mediaItem;
        // 防腐：异步补元数据（getMusicInfo）可能带回数字/脏封面，
        // 与 resetMediaItem 形成数据层双保险，杜绝 currentMusicAtom 被污染
        return sanitizeMediaArtwork(merged);
    }

    private sortByTimestampAndIndex(array: any[], newArray = false) {
        if (newArray) {
            array = [...array];
        }
        return array.sort((a, b) => {
            const ts = a[timeStampSymbol] - b[timeStampSymbol];
            if (ts !== 0) {
                return ts;
            }
            return a[sortIndexSymbol] - b[sortIndexSymbol];
        });
    }

    private getFakeNextTrack() {
        let track: Track | undefined;
        const repeatMode = this.repeatMode;
        if (repeatMode === MusicRepeatMode.SINGLE) {
            // 单曲循环
            track = this.getPlayListMusicAt(this.currentIndex) as Track;
        } else {
            // 下一曲
            track = this.getPlayListMusicAt(this.currentIndex + 1) as Track;
        }

        if (track) {
            return produce(track, _ => {
                _.url = TrackPlayer.fakeAudioUrl;
                _.$ = internalFakeSoundKey;
                _.artwork = resolveImportedAssetOrPath(ImgAsset.albumDefault) as unknown as any;
            });
        } else {
            // 只有列表长度为0时才会出现的特殊情况
            return {
                url: TrackPlayer.fakeAudioUrl,
                $: internalFakeSoundKey,
            } as Track;
        }
    }


    private async handlePlayFail(tryResume = true) {
        // 并发保护：坏源时 PlaybackError 可能连续触发，同时进来多个失败处理。
        // 只允许一个流程执行，其余直接丢弃，避免排队式地一首首往下切。
        if (this.handlingPlayFail) {
            return;
        }
        this.handlingPlayFail = true;
        // P1：业务事件注入可观测（底层态仍由 RNTP 镜像唯一驱动，避免双写失真）
        playerFSM.note(PlayEvent.ERROR, "handlePlayFail");
        try {
            // 记录失败时的播放进度，供 P3 恢复器做错误分类（起播失败 vs 中途断流）
            let lastKnownPosition = 0;
            // 配置为「失败自动暂停」时显式暂停，避免停在 Loading 或连锁切歌。
            if (this.configService.getConfig("basic.autoStopWhenError")) {
                try {
                    await ReactNativeTrackPlayer.pause();
                } catch { }
                return;
            }

            const now = Date.now();
            // 节流：3 秒内的重复失败不再处理。正常单曲失败只切一次；
            // 坏源密集触发时被这里挡住，不会「一两秒换一首」。
            if (now - this.playFailSkipAt < 3000) {
                return;
            }

            // 根治「播一半停住跳下一首」：PlaybackError 多数是带签名直链
            // 中途过期/断流，而非整首坏源。先尝试从断点重解析续播当前歌，
            // 成功就不切歌；只有续播失败/超限才降级为下面的切歌熔断逻辑。
            if (tryResume) {
                try {
                    lastKnownPosition = (await ReactNativeTrackPlayer.getProgress()).position ?? 0;
                } catch { }
                const position = lastKnownPosition;
                // 至少播过 3 秒才认为是"中途断流"；起播即失败(0)不算，避免
                // 坏源在开头反复续播。
                if (classifyFail(position) === FailKind.MIDSTREAM) {
                    const resumed = await this.resumeMidstream(position);
                    if (resumed) {
                        this.playFailSkipAt = Date.now();
                        return;
                    }
                }
            }

            // 连续失败上限：整张列表都是坏源时，最多自动切 2 首就停下，
            // 之后交由用户手动选择，避免把列表一次性切完。
            if (failCircuit.tripped) {
                failCircuit.reset();
                obs.warn("recovery", "连续失败熔断，停止自动切歌，交还用户控制");
                try {
                    await ReactNativeTrackPlayer.pause();
                } catch { }
                return;
            }

            // 标记当前歌为失败：自动切歌时跳过它，避免坏链绕一圈又切回来。
            // 失败集合/退避策略统一由 recovery 模块定义（P3 集中恢复器）。
            const failedItem = this.currentMusic;
            if (failedItem) {
                const failedKey = this.sourceCacheKey(failedItem);
                failedTracks.add(failedKey);
                obs.error("recovery", "标记失败歌，自动切歌将跳过", {
                    key: failedKey,
                    kind: classifyFail(lastKnownPosition),
                });
            }
            // 清掉坏链缓存：避免下次重解析命中同一条坏 URL。
            this.invalidateSourceCache(failedItem);

            this.playFailSkipAt = Date.now();
            failCircuit.increment();
            // 指数退避统一走 recovery 模块（500→1000→2000→4000ms 封顶），
            // 抑制请求风暴与通知栏抖动。
            await delay(backoffMs(failCircuit.consecutive));
            await this.skipToNextSkippingFailed();
        } finally {
            this.handlingPlayFail = false;
        }
    }

    /**
     * 【坏链容错 v1.0.3.10】自动切歌时跳过本轮已确认失败的歌，
     * 防止坏链在循环/单曲队列里绕回来反复触发 fatal。
     * 仅在自动失败处理中调用；用户手动点歌仍走 skipToNext/skipToPrevious，
     * 尊重用户选择（手动 play 会清除该歌失败标记）。
     */
    private async skipToNextSkippingFailed(): Promise<void> {
        if (this.isPlayListEmpty()) {
            this.setCurrentMusic(null);
            return;
        }
        const list = getDefaultStore().get(playListAtom);
        // 从下一首开始，最多找完整一圈
        for (let step = 1; step <= list.length; step++) {
            const candidate = this.getPlayListMusicAt(this.currentIndex + step);
            if (!candidate) {
                break;
            }
            if (!failedTracks.has(this.sourceCacheKey(candidate))) {
                await this.play(candidate, true);
                return;
            }
        }
        // 整张列表都是坏链：不再空转，停在本曲交由用户处理
        try {
            await ReactNativeTrackPlayer.pause();
        } catch { }
    }

    /**
     * 占位源卡死自愈（后台/锁屏快速切歌专用）。
     *
     * 场景：连续快速点下一首时，多次 play() 交错——前一次已 setQueue 占位源
     * （proposedAudioUrl），但其音源解析因 isCurrentMusic 守卫提前 return，
     * 没有走到 setTrackSource 把占位换成真实源；用户停在占位上 → 静默暂停。
     *
     * 处理：以当前音乐为准，同步重新解析真实源（缓存命中则零网络），
     * 替换队列首曲并从 0 播放；带并发锁，多次报错只自愈一次。
     */
    private async healStuckPlaceholder() {
        if (this.healingPlaceholder) {
            return;
        }
        this.healingPlaceholder = true;
        try {
            const musicItem = this.currentMusic;
            if (!musicItem) {
                return;
            }
            // 二次确认：仍是占位源才自愈（避免正常流程已替换后又覆盖）
            const currentTrack =
                await ReactNativeTrackPlayer.getActiveTrack();
            if (
                currentTrack?.url !== TrackPlayer.proposedAudioUrl &&
                currentTrack?.url !== TrackPlayer.fakeAudioUrl
            ) {
                return;
            }
            trace("占位源补装自愈", { title: musicItem.title });
            await this.play(musicItem, true);
        } finally {
            this.healingPlaceholder = false;
        }
    }

    /** 正常起播成功时重置连续失败计数（由 play 成功路径调用） */
    private markPlaySuccess() {
        // P1：业务事件注入可观测（底层态仍由 RNTP 镜像唯一驱动）
        playerFSM.note(PlayEvent.READY, "play 成功");
        failCircuit.reset();
        // 起播成功说明音源可用：清掉该歌的中途续播记录 + 失败标记，
        // 让下次 url 真正过期时仍能重新获得续播机会。
        const musicItem = this.currentMusic;
        if (musicItem) {
            const key = this.sourceCacheKey(musicItem);
            this.midstreamRetryAt.delete(key);
            failedTracks.delete(key);
        }
    }

    /**
     * 播放中途 url 过期/断流导致「被判定结束」时的续播（核心根治逻辑）。
     * 不强推、不切下一首：强制让旧缓存失效 → 按质量降级链重新解析最新 url →
     * 用新源替换队列首曲 → seek 回断点继续播放。
     *
     * @param resumePosition 续播起的进度（秒）
     * @returns true=已成功续播；false=重试超限/解析失败，调用方应降级为切下一首
     */
    private async resumeMidstream(resumePosition: number): Promise<boolean> {
        const musicItem = this.currentMusic;
        if (!musicItem) {
            return false;
        }
        const key = this.sourceCacheKey(musicItem);
        const now = Date.now();
        // 清理窗口外的旧记录
        const recent = (this.midstreamRetryAt.get(key) ?? []).filter(
            t => now - t < TrackPlayer.midstreamRetryWindow,
        );
        if (recent.length >= TrackPlayer.maxMidstreamRetry) {
            // 短时间内已连续续播多次仍失败 → 判定为坏源，交回调用方切歌
            this.midstreamRetryAt.delete(key);
            errorLog("中途续播重试超限，降级切歌", { key, resumePosition });
            return false;
        }
        recent.push(now);
        this.midstreamRetryAt.set(key, recent);

        let resumeOk = false;
        try {
            // 强制丢弃旧缓存（带签名直链很可能已过期），走完整质量降级链重新取源
            this.invalidateSourceCache(musicItem);
            const plugin =
                this.pluginManagerService.getByMedia(musicItem) ??
                this.pluginManagerService.getByName(musicItem.platform);
            const qualityOrder = getQualityOrder(
                this.configService.getConfig("basic.defaultPlayQuality") ?? "standard",
                this.configService.getConfig("basic.playQualityOrder") ?? "asc",
            );
            const resolved = await this.resolveMediaSource(musicItem, qualityOrder, plugin);
            let source = resolved?.source ?? null;

            // 兜底：插件没解析出，尝试歌曲内嵌的多质量源
            if (!isPlayableUrl(source?.url) && musicItem.source) {
                for (const q of qualityOrder) {
                    if (isPlayableUrl(musicItem.source[q]?.url)) {
                        source = musicItem.source[q]!;
                        this.setQuality(q);
                        break;
                    }
                }
            }
            if (!isPlayableUrl(source?.url)) {
                return false;
            }
            // await 期间用户可能已切歌，避免把旧歌的源写回当前队列
            if (!this.isCurrentMusic(musicItem)) {
                return false;
            }

            const track = this.mergeTrackSource(musicItem, source!) as unknown as Track;
            // autoPlay=false：先替换队列并 seek 回断点，再统一 play，避免闪一下从头播
            await this.setTrackSource(track, false);
            const seekTo = Math.max(0, resumePosition - 0.5);
            await this.seekTo(seekTo);
            await ReactNativeTrackPlayer.play();
            resumeOk = true;
            trace("中途续播成功", { key, from: seekTo });
        } catch (e) {
            errorLog("中途续播失败", e);
            resumeOk = false;
        }
        return resumeOk;
    }

    /**
 *
 * @param musicItem 音乐类型
 * @param type 媒体类型
 * @param abortFunction 如果函数为true，则中断
 * @returns
 */
    private async getSimilarMusic<T extends ICommon.SupportMediaType>(
        musicItem: IMusic.IMusicItem,
        type: T = "music" as T,
        abortFunction?: () => boolean,
    ): Promise<ICommon.SupportMediaItemBase[T] | null> {
        const keyword = musicItem.alias || musicItem.title;
        const plugins = this.pluginManagerService.getSearchablePlugins(type);

        let distance = Infinity;
        let minDistanceMusicItem;
        let targetPlugin;

        const startTime = Date.now();

        for (let plugin of plugins) {
            // 超时时间：8s
            if (abortFunction?.() || Date.now() - startTime > 8000) {
                break;
            }
            if (plugin.name === musicItem.platform) {
                continue;
            }
            const results = await plugin.methods
                .search(keyword, 1, type)
                .catch(() => null);

            // 取前两个
            const firstTwo = results?.data?.slice(0, 2) || [];

            for (let item of firstTwo) {
                if (item.title === keyword && item.artist === musicItem.artist) {
                    distance = 0;
                    minDistanceMusicItem = item;
                    targetPlugin = plugin;
                    break;
                } else {
                    const dist =
                        minDistance(keyword, item.title) +
                        minDistance(item.artist, musicItem.artist);
                    if (dist < distance) {
                        distance = dist;
                        minDistanceMusicItem = item;
                        targetPlugin = plugin;
                    }
                }
            }

            if (distance === 0) {
                break;
            }
        }
        if (minDistanceMusicItem && targetPlugin) {
            return minDistanceMusicItem as ICommon.SupportMediaItemBase[T];
        }

        return null;
    }


    private patchMediaArtwork(track: Track) {
        // Bug: React native track player 在设置音频时，artwork不能为null，并且部分情况下artwork不能为ImageSource类型
        if (!track) {
            return null;
        }
        return {
            ...track,
            artwork: resolveImportedAssetOrPath(
                track.artwork?.trim?.()?.length ? track.artwork : ImgAsset.albumDefault,
            ) as unknown as any,
        };
    }

}

export const usePlayList = () => useAtomValue(playListAtom);
export const useCurrentMusic = () => useAtomValue(currentMusicAtom);
export const useRepeatMode = () => useAtomValue(repeatModeAtom);
export const useMusicQuality = () => useAtomValue(qualityAtom);
export function useMusicState() {
    const playbackState = usePlaybackState();

    return playbackState.state;
}
export { State as MusicState, useProgress };

enum PlayFailReason {
    /** 禁止移动网络播放 */
    FORBID_CELLUAR_NETWORK_PLAY = "FORBID_CELLUAR_NETWORK_PLAY",
    /** 播放列表为空 */
    PLAY_LIST_IS_EMPTY = "PLAY_LIST_IS_EMPTY",
    /** 无效源 */
    INVALID_SOURCE = "INVALID_SOURCE",
    /** 非当前音乐 */
}

const trackPlayer = new TrackPlayer();
export default trackPlayer;