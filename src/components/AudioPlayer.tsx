"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { Play, Pause, Link as LinkIcon, Loader2, History, Trash2, Users } from "lucide-react";
import { useStorage, useMutation, useOthers } from "@liveblocks/react/suspense";

interface HistoryItem {
    url: string;
    title: string;
    addedAt: number;
    [key: string]: string | number; // 添加索引签名以符合 JsonObject 类型
}

export default function AudioPlayer() {
    // ==============================
    // 1. 云端状态
    // ==============================
    const currentSrc = useStorage((root) => root.currentSrc);
    const history = useStorage((root) => root.history) as readonly HistoryItem[] | null;

    // 核心：时间同步状态
    const startedAt = useStorage((root) => root.startedAt) as number | null; // 开始播放的时间戳
    const pausedAt = useStorage((root) => root.pausedAt) as number; // 暂停时的进度

    // 派生状态：是否正在播放 (如果 startedAt 有值，就是在播放)
    const isPlaying = startedAt !== null;

    const others = useOthers();

    // ==============================
    // 2. 本地状态
    // ==============================
    const [inputUrl, setInputUrl] = useState("");
    const [showHistory, setShowHistory] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [isDragging, setIsDragging] = useState(false);

    const audioRef = useRef<HTMLAudioElement>(null);

    // ==============================
    // 3. Mutations (核心算法修改)
    // ==============================

    // 播放：记录当前时间戳
    const handlePlay = useMutation(({ storage }) => {
        // 只有暂停时才能点播放
        const currentPausedAt = storage.get("pausedAt") as number;
        // 设定开始时间 = 当前真实时间
        storage.set("startedAt", Date.now());
        // 保持进度位置不变
        storage.set("pausedAt", currentPausedAt);
    }, []);

    // 暂停：计算当前进度并保存
    const handlePause = useMutation(({ storage }) => {
        // 计算暂停这一刻的准确进度
        const start = storage.get("startedAt") as number;
        const oldPausedAt = storage.get("pausedAt") as number;

        if (start) {
            const elapsed = (Date.now() - start) / 1000;
            const newPausedAt = oldPausedAt + elapsed;
            storage.set("pausedAt", newPausedAt);
        }

        storage.set("startedAt", null); // 清空开始时间，标记为暂停
    }, []);

    // 拖拽跳转 (Seek)
    const handleSeek = useMutation(({ storage }, newTime: number) => {
        storage.set("pausedAt", newTime); // 设定新的基准进度

        // 如果正在播放，重置“开始时间”为现在，相当于从新位置重新起跑
        if (storage.get("startedAt")) {
            storage.set("startedAt", Date.now());
        }
    }, []);

    // 切歌
    const playNewTrack = useMutation(({ storage }, { url, title }: { url: string, title: string }) => {
        storage.set("currentSrc", url);
        storage.set("pausedAt", 0);      // 进度归零
        storage.set("startedAt", Date.now()); // 立即开始播放

        // 历史记录逻辑保持不变
        const currentHistory = (storage.get("history") as readonly HistoryItem[] | null) || [];
        const newEntry = { url, title, addedAt: Date.now() };
        const filteredHistory = currentHistory.filter((item) => item.url !== url);
        const newHistory = [newEntry, ...filteredHistory].slice(0, 15);
        storage.set("history", newHistory);
    }, []);

    const clearHistory = useMutation(({ storage }) => {
        storage.set("history", []);
    }, []);

    // ==============================
    // 4. 核心同步逻辑 (Sync Engine)
    // ==============================

    // 计算当前应该播放到的时间
    const calculateActualTime = useCallback(() => {
        if (!startedAt) return pausedAt; // 如果暂停，直接返回暂停位置

        // 如果播放中：(当前系统时间 - 点击播放时间) + 初始进度
        const secondsSinceStart = (Date.now() - startedAt) / 1000;
        return pausedAt + secondsSinceStart;
    }, [startedAt, pausedAt]);

    // 监听云端状态变化，校准播放器
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        // 1. 处理播放/暂停状态
        if (isPlaying) {
            audio.play().catch(() => { });
        } else {
            audio.pause();
        }

        // 2. 核心：时间校准
        const targetTime = calculateActualTime();

        // 只有当偏差超过 1.5秒时才强制跳转 (避免网络波动导致声音鬼畜)
        // 另外，如果是刚刚进来 (audio.currentTime 接近 0)，也强制同步
        if (Math.abs(audio.currentTime - targetTime) > 1.5) {
            console.log("检测到时间偏差，正在同步...", audio.currentTime, "->", targetTime);
            audio.currentTime = targetTime;
            setCurrentTime(targetTime);
        }

    }, [isPlaying, startedAt, pausedAt, calculateActualTime, currentSrc]);


    // ==============================
    // 5. 本地 UI 刷新 (RequestAnimationFrame)
    // ==============================
    // 因为云端不存每秒的变化，我们需要自己在本地让进度条跑起来
    useEffect(() => {
        if (!isPlaying) return;

        const interval = setInterval(() => {
            // 每一秒检查一次：现在的真实进度应该是多少？
            // 这样显示的进度条就是由云端数据推算出来的，绝对准确
            if (!isDragging) {
                const realTime = calculateActualTime();
                setCurrentTime(realTime);
            }
        }, 100); // 100ms 刷新一次保证流畅

        return () => clearInterval(interval);
    }, [isPlaying, calculateActualTime, isDragging]);


    // ==============================
    // 6. 辅助函数
    // ==============================
    const parseAndPlay = async (url: string) => {
        setIsLoading(true);
        setErrorMsg("");
        try {
            let finalUrl = url;
            let finalTitle = "未知音频";

            if (url.match(/\.(mp3|m4a|wav)$/i) || url.startsWith('/audio/')) {
                finalTitle = url.split('/').pop() || "音频文件";
            } else {
                const response = await fetch('/api/parse-audio', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ url })
                });
                const data = await response.json();
                if (!data.success || !data.audioUrl) throw new Error(data.error || "无法提取音频");
                finalUrl = data.audioUrl;
                finalTitle = data.title || "网页音频";
            }
            playNewTrack({ url: finalUrl, title: finalTitle });
            setInputUrl("");
        } catch (error: any) {
            setErrorMsg(error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (inputUrl.trim()) parseAndPlay(inputUrl.trim());
    };

    const formatTime = (time: number) => {
        if (!time || isNaN(time)) return "00:00";
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    };

    // ... 前面的逻辑代码 (useStorage, mutations, useEffects) 保持不变 ...

    // 🎨 计算进度百分比 (0 - 100)，用于动态背景
    const progressPercent = duration ? (currentTime / duration) * 100 : 0;

    // ==============================
    // 6. 渲染 UI (移动端 + 进度条美化版)
    // ==============================
    return (
        <div className="w-full px-0 py-4 flex flex-col justify-center min-h-[50vh]">
            {/* 卡片容器：手机端铺满，大屏端圆角阴影 */}
            <div className="bg-white/90 backdrop-blur-sm md:bg-white p-0 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl md:shadow-2xl border-0 md:border border-gray-100 transition-all max-w-4xl md:mx-auto w-full">

                {/* 顶部：标题 + 在线人数 */}
                <div className="flex items-center justify-between w-full mb-4 sm:mb-6">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                        <h2 className="text-base sm:text-lg font-bold text-gray-800 tracking-tight">Together FM</h2>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-semibold shadow-inner">
                        <Users size={12} />
                        <span>{others.length + 1}</span>
                    </div>
                </div>

                {/* 隐藏的 Audio 元素 (保持不变) */}
                <audio
                    ref={audioRef}
                    src={currentSrc as string}
                    onLoadedMetadata={(e) => {
                        setDuration(e.currentTarget.duration);
                        const targetTime = calculateActualTime();
                        e.currentTarget.currentTime = targetTime;
                        if (isPlaying) e.currentTarget.play().catch(() => { });
                    }}
                    onEnded={() => handlePause()}
                />


                {/* 歌曲信息 */}
                <div className="text-left mb-4 sm:mb-6">
                    <h3 className="text-lg sm:text-xl font-black text-gray-800 truncate leading-tight">
                        {history && history[0] ? history[0].title : ((currentSrc as string)?.split('/').pop() || "等待播放")}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1">
                        {history && history[0] ? "来自历史记录" : "即时分享"}
                    </p>
                </div>

                {/* 🎚️ 核心升级：美化版进度条 */}
                <div className="w-full space-y-2 mb-6 sm:mb-8 select-none">
                    <div className="relative w-full h-8 sm:h-6 flex items-center group">
                        {/* 这是一个自定义样式的 input range */}
                        <input
                            type="range"
                            min={0}
                            max={duration || 100}
                            value={currentTime}
                            onChange={(e) => {
                                setIsDragging(true);
                                setCurrentTime(Number(e.target.value));
                            }}
                            onMouseUp={(e) => {
                                setIsDragging(false);
                                handleSeek(Number(e.currentTarget.value));
                            }}
                            onTouchEnd={(e) => {
                                setIsDragging(false);
                                handleSeek(Number(e.currentTarget.value));
                            }}
                            // ✨ 魔法就在这里：利用 background gradient 实现“已播放变色”
                            style={{
                                background: `linear-gradient(to right, #2563eb ${progressPercent}%, #e5e7eb ${progressPercent}%)`
                            }}
                            className="
                        absolute w-full h-2 sm:h-1.5 rounded-full appearance-none cursor-pointer touch-none
                        bg-gray-200
                        [&::-webkit-slider-thumb]:appearance-none
                        [&::-webkit-slider-thumb]:w-5
                        [&::-webkit-slider-thumb]:h-5
                        sm:[&::-webkit-slider-thumb]:w-4
                        sm:[&::-webkit-slider-thumb]:h-4
                        [&::-webkit-slider-thumb]:rounded-full
                        [&::-webkit-slider-thumb]:bg-white
                        [&::-webkit-slider-thumb]:shadow-[0_2px_6px_rgba(0,0,0,0.3)]
                        [&::-webkit-slider-thumb]:border-[0.5px]
                        [&::-webkit-slider-thumb]:border-gray-200
                        [&::-webkit-slider-thumb]:transition-transform
                        hover:[&::-webkit-slider-thumb]:scale-125
                        active:[&::-webkit-slider-thumb]:scale-125
                        [&::-moz-range-thumb]:appearance-none
                        [&::-moz-range-thumb]:w-5
                        [&::-moz-range-thumb]:h-5
                        sm:[&::-moz-range-thumb]:w-4
                        sm:[&::-moz-range-thumb]:h-4
                        [&::-moz-range-thumb]:rounded-full
                        [&::-moz-range-thumb]:bg-white
                        [&::-moz-range-thumb]:border-0
                        [&::-moz-range-thumb]:shadow-[0_2px_6px_rgba(0,0,0,0.3)]
                    "
                        />
                    </div>

                    <div className="flex justify-between text-xs font-bold text-gray-400 font-mono tracking-wide">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(duration)}</span>
                    </div>
                </div>

                {/* 🎮 控制按钮区 */}
                <div className="flex items-center justify-between mb-6 sm:mb-8">
                    <button
                        onClick={() => setShowHistory(!showHistory)}
                        className={`p-2.5 sm:p-3 rounded-xl transition-all ${showHistory ? 'bg-blue-50 text-blue-600' : 'text-gray-400 hover:bg-gray-50'}`}
                    >
                        <History size={20} className="sm:w-[22px] sm:h-[22px]" />
                    </button>

                    {/* 主播放按钮：超大触控区 */}
                    <button
                        onClick={() => isPlaying ? handlePause() : handlePlay()}
                        className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-all shadow-xl active:scale-95 ${isPlaying
                            ? "bg-white text-gray-800 border-2 border-gray-100 shadow-sm"
                            : "bg-gray-900 text-white shadow-blue-900/20"
                            }`}
                    >
                        {isPlaying
                            ? <Pause size={28} fill="currentColor" className="opacity-80 sm:w-8 sm:h-8" />
                            : <Play size={28} fill="currentColor" className="ml-1 sm:w-8 sm:h-8" />
                        }
                    </button>

                    <button
                        onClick={clearHistory}
                        className="p-2.5 sm:p-3 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                    >
                        <Trash2 size={20} className="sm:w-[22px] sm:h-[22px]" />
                    </button>
                </div>

                {/* 📜 历史记录面板 (动画展开) */}
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${showHistory ? 'max-h-60 opacity-100 mt-4' : 'max-h-0 opacity-0'}`}>
                    <div className="bg-gray-50 rounded-2xl p-1.5 sm:p-2 border border-gray-100">
                        <div className="space-y-1">
                            {history?.map((item, index) => (
                                <button
                                    key={index}
                                    onClick={() => playNewTrack({ url: item.url, title: item.title })}
                                    className={`w-full text-left p-2.5 sm:p-3 rounded-xl flex items-center gap-2 sm:gap-3 transition-all ${currentSrc === item.url ? "bg-white shadow-sm ring-1 ring-black/5" : "hover:bg-gray-200/50"
                                        }`}
                                >
                                    <span className={`text-xs font-bold w-3 sm:w-4 flex-shrink-0 ${currentSrc === item.url ? "text-blue-600" : "text-gray-300"}`}>
                                        {index + 1}
                                    </span>
                                    <span className={`text-xs sm:text-sm font-medium truncate flex-1 ${currentSrc === item.url ? "text-gray-900" : "text-gray-500"}`}>
                                        {item.title}
                                    </span>
                                    {currentSrc === item.url && <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0"></div>}
                                </button>
                            )) || <p className="text-xs text-gray-400 text-center py-4">暂无记录</p>}
                        </div>
                    </div>
                </div>

                {/* 🔗 输入框区 */}
                <form onSubmit={handleSubmit} className="mt-4 sm:mt-6 relative group">
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-gray-400">
                        <LinkIcon size={16} />
                    </div>
                    <input
                        type="text"
                        placeholder="粘贴音频链接..."
                        value={inputUrl}
                        onChange={(e) => {
                            setInputUrl(e.target.value);
                            setErrorMsg("");
                        }}
                        disabled={isLoading}
                        className="w-full pl-10 pr-12 py-3.5 sm:py-4 bg-gray-50 border-0 rounded-2xl text-sm font-medium text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all"
                    />
                    <button
                        type="submit"
                        disabled={!inputUrl.trim() || isLoading}
                        className="absolute right-1.5 sm:right-2 top-1.5 sm:top-2 bottom-1.5 sm:bottom-2 aspect-square bg-white shadow-sm border border-gray-100 text-blue-600 rounded-xl hover:bg-blue-50 disabled:opacity-50 disabled:bg-transparent disabled:shadow-none flex items-center justify-center transition-all"
                    >
                        {isLoading ? <Loader2 size={16} className="animate-spin sm:w-[18px] sm:h-[18px]" /> : <Play size={16} fill="currentColor" className="sm:w-[18px] sm:h-[18px]" />}
                    </button>
                </form>
                {errorMsg && <p className="text-xs text-red-500 mt-2 text-center font-medium">{errorMsg}</p>}

            </div>
        </div>
    );
}