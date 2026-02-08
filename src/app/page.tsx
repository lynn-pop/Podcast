// app/page.tsx
import AudioPlayer from "@/components/AudioPlayer";
import { Room } from "./Room";

export default function Home() {
  return (
    // 简单的 Flex 布局让内容居中
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4">
      <div className="z-10 w-full max-w-5xl items-center justify-between font-mono text-sm lg:flex flex-col">
        <h1 className="text-4xl font-bold mb-8 text-blue-600">
          Podcast AI Sync
        </h1>
        <p className="mb-8 text-gray-600">你的 AI 陪听助手</p>
        <Room>
          <AudioPlayer />
        </Room>

      </div>
    </main>
  );
}