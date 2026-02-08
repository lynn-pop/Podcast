// app/Room.tsx
"use client";

import { ReactNode } from "react";
import {
        LiveblocksProvider,
        RoomProvider,
        ClientSideSuspense,
} from "@liveblocks/react/suspense";

export function Room({ children }: { children: ReactNode }) {
        const apiKey = process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY || "pk_dev_X-cxG_Ddwo6g9WOnTXaawyZfiiesMYits_wV9WlykHc7lLlCei9JCQBEL2jIDp62";

        return (
                <LiveblocksProvider publicApiKey={apiKey}>
                        <RoomProvider
                                id="dev-room"
                                initialStorage={{
                                        currentSrc: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
                                        history: [],

                                        // === 核心修改 ===
                                        // 不再存 isPlaying，而是用 startedAt 是否为 null 来判断是否在播放
                                        // 如果是数字，说明正在播放（记录的是开始那一刻的时间戳）
                                        // 如果是 null，说明暂停中
                                        startedAt: null,

                                        // 记录上次暂停时的进度位置（秒）
                                        pausedAt: 0,
                                }}
                        >
                                <ClientSideSuspense fallback={<div className="flex items-center justify-center h-screen text-blue-600">正在连接房间...</div>}>
                                        {children}
                                </ClientSideSuspense>
                        </RoomProvider>
                </LiveblocksProvider>
        );
}