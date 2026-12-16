---
layout: home
hero:
  name: DeLive
  text: 桌面转录工作台
  tagline: 捕获系统音频 · 十四大 ASR 后端转录 · AI 复盘 — 纠错、摘要、对话、思维导图，全部本地优先
  image:
    src: /logo.svg
    alt: DeLive
  actions:
    - theme: brand
      text: 下载 v2.4.0-beta.4
      link: https://github.com/XimilalaXiang/DeLive/releases/tag/v2.4.0-beta.4
    - theme: alt
      text: 快速开始 →
      link: /zh/guide/getting-started
    - theme: alt
      text: API 参考
      link: /zh/api/rest
features:
  - icon: 🎙️
    title: 十四大 ASR 后端，统一界面
    details: Soniox、火山引擎、ElevenLabs、Mistral AI、Gladia、Deepgram、AssemblyAI、60db、Cloudflare Workers AI、硅基流动、Groq、本地 OpenAI 兼容、本地 FunASR / SenseVoice、本地 whisper.cpp — 三种执行模式覆盖所有场景。
  - icon: 🧠
    title: AI 复盘工作台
    details: 全页工作台，四个标签页 — 转录（带 AI 侧边栏）、总结（概览、行动项、关键词）、多线程对话（流式输出）、Markmap 思维导图。AI 纠错支持智能文本源选择。
  - icon: 💬
    title: 悬浮字幕窗
    details: 始终置顶、可拖拽的字幕窗口，支持原文、翻译和双语三种模式。字体、颜色、阴影、背景完全可自定义。
  - icon: 🔒
    title: 本地优先 & 安全
    details: 会话存储在 IndexedDB，主进程凭据保险库基于 Electron safeStorage，上下文隔离、可信窗口 IPC、CSP 注入、导航守卫。数据不离开你的设备。
  - icon: 🌐
    title: 开放 API 与 MCP 生态
    details: 本地 REST API（8 个端点）、实时 WebSocket 流、独立 MCP 服务器（支持 Claude Desktop 和 Cursor）、Agent Skill 定义、Agent Skills 一键调用转录 — AI 集成一步到位。
  - icon: 📁
    title: 文件转录
    details: 上传音频/视频文件，可使用全部 14 种 Provider 转录，从云端引擎到完全本地的 whisper.cpp 与 FunASR / SenseVoice。大压缩文件由内置 ffmpeg 解码；异步任务中断后可续查。
  - icon: 🎨
    title: 八套主题，明暗切换
    details: 紫罗兰、青蓝、玫瑰、绿色、琥珀、樱粉、石板灰、橙韵八种配色。全新持久化侧栏导航和命令面板（Ctrl+K）。
---

<style>
:root {
  --vp-home-hero-name-color: transparent;
  --vp-home-hero-name-background: -webkit-linear-gradient(120deg, #0ea5e9 30%, #6366f1);
  --vp-home-hero-image-background-image: linear-gradient(-45deg, #0ea5e940 50%, #6366f140 50%);
  --vp-home-hero-image-filter: blur(44px);
}

@media (min-width: 640px) {
  :root {
    --vp-home-hero-image-filter: blur(56px);
  }
}

@media (min-width: 960px) {
  :root {
    --vp-home-hero-image-filter: blur(68px);
  }
}

.screenshots {
  max-width: 1152px;
  margin: 0 auto;
  padding: 48px 24px 0;
}

.screenshots h2 {
  text-align: center;
  font-size: 1.8rem;
  font-weight: 700;
  margin-bottom: 8px;
}

.screenshots .subtitle {
  text-align: center;
  color: var(--vp-c-text-2);
  margin-bottom: 32px;
  font-size: 1.05rem;
}

.screenshot-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-bottom: 24px;
}

@media (max-width: 768px) {
  .screenshot-grid {
    grid-template-columns: 1fr;
  }
}

.screenshot-card {
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  overflow: hidden;
  background: var(--vp-c-bg-soft);
  transition: transform 0.2s, box-shadow 0.2s;
}

.screenshot-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0,0,0,0.08);
}

.screenshot-card img {
  width: 100%;
  display: block;
}

.screenshot-card .caption {
  padding: 12px 16px;
  font-size: 0.9rem;
  font-weight: 600;
  text-align: center;
  color: var(--vp-c-text-1);
}

.whats-new {
  max-width: 1152px;
  margin: 0 auto;
  padding: 48px 24px;
}

.whats-new h2 {
  text-align: center;
  font-size: 1.8rem;
  font-weight: 700;
  margin-bottom: 8px;
}

.whats-new .subtitle {
  text-align: center;
  color: var(--vp-c-text-2);
  margin-bottom: 32px;
  font-size: 1.05rem;
}

.new-features {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

@media (max-width: 768px) {
  .new-features {
    grid-template-columns: 1fr;
  }
}

.new-feature {
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

.new-feature .icon {
  font-size: 1.4rem;
  margin-bottom: 8px;
}

.new-feature h3 {
  font-size: 1rem;
  font-weight: 600;
  margin-bottom: 6px;
}

.new-feature p {
  font-size: 0.88rem;
  color: var(--vp-c-text-2);
  line-height: 1.5;
  margin: 0;
}

.platforms {
  max-width: 1152px;
  margin: 0 auto;
  padding: 24px 24px 64px;
  text-align: center;
}

.platforms h2 {
  font-size: 1.8rem;
  font-weight: 700;
  margin-bottom: 8px;
}

.platforms .subtitle {
  color: var(--vp-c-text-2);
  margin-bottom: 24px;
  font-size: 1.05rem;
}

.platform-badges {
  display: flex;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.platform-badges a img {
  height: 40px;
}
</style>

<div class="screenshots">
  <h2>功能一览</h2>
  <p class="subtitle">实时转录、AI 复盘、智能归档 — 尽在一个桌面应用</p>
  <div class="screenshot-grid">
    <div class="screenshot-card">
      <img src="/images/screenshot-live.png" alt="实时转录" />
      <div class="caption">实时转录</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-caption-overlay.png" alt="悬浮字幕" />
      <div class="caption">悬浮字幕窗</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-mcp-integration.png" alt="MCP 集成" />
      <div class="caption">MCP 集成</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-ai-overview.png" alt="AI 概览" />
      <div class="caption">AI 概览与 Briefing</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-ai-correction.png" alt="AI 纠错" />
      <div class="caption">AI 转录纠错</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-ai-chat.png" alt="AI 对话" />
      <div class="caption">AI 对话（带引用）</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-mindmap.png" alt="思维导图" />
      <div class="caption">思维导图可视化</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-review-history.png" alt="复盘历史" />
      <div class="caption">复盘与历史</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-topics-view.png" alt="主题管理" />
      <div class="caption">主题归类管理</div>
    </div>
    <div class="screenshot-card">
      <img src="/images/screenshot-settings-api.png" alt="设置" />
      <div class="caption">设置与配置</div>
    </div>
  </div>
</div>

<div class="whats-new">
  <h2>最新特性</h2>
  <p class="subtitle">v2.4 Beta 新特性：凭据保险库、长会话性能、更完整的音频与复盘工作流</p>
  <div class="new-features">
    <div class="new-feature">
      <div class="icon">🔐</div>
      <h3>主进程凭据保险库</h3>
      <p>云端 Provider、AI 与云备份密钥保存在 Electron safeStorage；渲染进程设置只显示掩码占位符，通过白名单 Header、WS 代理和 Soniox Relay 注入真实密钥。</p>
    </div>
    <div class="new-feature">
      <div class="icon">⚡</div>
      <h3>长会话性能</h3>
      <p>append-only 转录热路径、批量 UI/字幕更新、会话详情懒加载、Worker 搜索、ffmpeg 压缩音频解码，以及 MediaRecorder/PCM 重连缓冲。</p>
    </div>
    <div class="new-feature">
      <div class="icon">🧠</div>
      <h3>长文本 AI</h3>
      <p>分块 AI 纠错与检测、map-reduce 简报和思维导图、检索式问答、术语表提示，以及可选跨会话 RAG。</p>
    </div>
    <div class="new-feature">
      <div class="icon">🎙️</div>
      <h3>音频工作流</h3>
      <p>系统音频 + 麦克风混音、会话音频回放、逐段编辑、版本历史，以及带录制计时的 RMS 实时音量条。</p>
    </div>
    <div class="new-feature">
      <div class="icon">📤</div>
      <h3>导出与集成</h3>
      <p>TXT、Markdown、JSON、SRT、VTT、DOCX、PDF、Copy Markdown、Obsidian 库导出、完成 Webhook，以及 MCP 会话列表/导出工具。</p>
    </div>
    <div class="new-feature">
      <div class="icon">🛡️</div>
      <h3>安全工程</h3>
      <p>凭据保险库/Header 代理、IPC trusted-sender 校验、sandbox/fuses/CSP、runtime 二进制 SHA-256/签名校验、发布签名 hooks、校验和与 SLSA provenance。</p>
    </div>
    <div class="new-feature">
      <div class="icon">🧪</div>
      <h3>质量门禁</h3>
      <p>server/MCP 审计修复、文档漂移与 OpenAPI 路由检查、Provider registry 契约测试，以及使用假本地 ASR Provider 的 Electron Playwright E2E。</p>
    </div>
    <div class="new-feature">
      <div class="icon">✅</div>
      <h3>88 个文件、495 个测试通过</h3>
      <p>覆盖率阈值，以及实时录制、回顾/导出、会话详情懒加载和音频解码测试。</p>
    </div>
  </div>
</div>

<div class="platforms">
  <h2>跨平台支持</h2>
  <p class="subtitle">Windows、macOS（Intel 与 Apple Silicon）、Linux 全平台覆盖</p>
  <div class="platform-badges">
    <a href="https://github.com/XimilalaXiang/DeLive/releases/tag/v2.4.0-beta.4"><img src="https://img.shields.io/badge/Windows-下载-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Windows" /></a>
    <a href="https://github.com/XimilalaXiang/DeLive/releases/tag/v2.4.0-beta.4"><img src="https://img.shields.io/badge/macOS-下载-000000?style=for-the-badge&logo=apple&logoColor=white" alt="macOS" /></a>
    <a href="https://github.com/XimilalaXiang/DeLive/releases/tag/v2.4.0-beta.4"><img src="https://img.shields.io/badge/Linux-下载-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Linux" /></a>
  </div>
</div>
