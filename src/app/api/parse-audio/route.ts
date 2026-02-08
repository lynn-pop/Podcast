// ============================================================
// 📡 API 路由：解析网页中的音频 URL
// ============================================================
// 功能：接收一个网页链接，提取其中的音频 URL
// 原理：抓取网页 HTML，查找 <meta property="og:audio"> 标签
// ============================================================

import { NextRequest, NextResponse } from 'next/server';

// 定义返回数据的类型
interface ParseResult {
      success: boolean;
      audioUrl?: string;
      error?: string;
      title?: string;
}

export async function POST(request: NextRequest) {
      try {
            // 1. 获取前端发送的 URL
            const { url } = await request.json();

            // 验证：URL 不能为空
            if (!url) {
                  return NextResponse.json({
                        success: false,
                        error: '请提供有效的 URL'
                  } as ParseResult, { status: 400 });
            }

            // 2. 发送请求获取网页 HTML
            // 💡 模拟浏览器请求头，避免被网站拦截
            const response = await fetch(url, {
                  headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                  },
                  // 设置超时时间
                  signal: AbortSignal.timeout(10000) // 10秒超时
            });

            // 检查请求是否成功
            if (!response.ok) {
                  return NextResponse.json({
                        success: false,
                        error: `网页请求失败：HTTP ${response.status}`
                  } as ParseResult, { status: 500 });
            }

            // 3. 获取 HTML 内容
            const html = await response.text();

            // 4. 解析 HTML，提取音频 URL
            // 💡 使用正则表达式查找 <meta property="og:audio" content="...">
            const audioMatch = html.match(/<meta[^>]*property=["']og:audio["'][^>]*content=["']([^"']+)["']/i);

            // 也尝试查找标题
            const titleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i);

            // 5. 返回结果
            if (audioMatch && audioMatch[1]) {
                  return NextResponse.json({
                        success: true,
                        audioUrl: audioMatch[1],
                        title: titleMatch ? titleMatch[1] : undefined
                  } as ParseResult);
            } else {
                  // 尝试其他可能的音频标签
                  const alternativeMatch = html.match(/<audio[^>]*src=["']([^"']+)["']/i);

                  if (alternativeMatch && alternativeMatch[1]) {
                        return NextResponse.json({
                              success: true,
                              audioUrl: alternativeMatch[1],
                              title: titleMatch ? titleMatch[1] : undefined
                        } as ParseResult);
                  }

                  return NextResponse.json({
                        success: false,
                        error: '该网页未找到音频 URL（未找到 og:audio 或 audio 标签）'
                  } as ParseResult, { status: 404 });
            }

      } catch (error: any) {
            console.error('解析音频 URL 失败:', error);

            return NextResponse.json({
                  success: false,
                  error: error.message || '解析失败，请检查 URL 是否正确'
            } as ParseResult, { status: 500 });
      }
}

// ============================================================
// 📝 使用说明
// ============================================================
//
// 前端调用示例：
//
// const response = await fetch('/api/parse-audio', {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({ url: 'https://example.com/podcast' })
// });
//
// const data = await response.json();
// if (data.success) {
//     console.log('音频URL:', data.audioUrl);
// }
//
// ============================================================

