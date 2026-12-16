<div align="center">

<img src="assets/header.png" width="100%" alt="DeLive Banner" />

---

系統音訊擷取 | 多 Provider ASR | 本地優先的 AI 複盤工作台

[English](./README.md) | [简体中文](./README_ZH.md) | 繁體中文 | [日本語](./README_JA.md)

[![版本](https://img.shields.io/github/v/release/XimilalaXiang/DeLive?label=版本&color=blue)](https://github.com/XimilalaXiang/DeLive/releases)
[![授權](https://img.shields.io/github/license/XimilalaXiang/DeLive?label=授權&color=green)](https://github.com/XimilalaXiang/DeLive/blob/main/LICENSE)
[![Platform](https://img.shields.io/badge/Windows-0078D6?logo=windows&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases)
[![Platform](https://img.shields.io/badge/macOS-000000?logo=apple&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases)
[![Platform](https://img.shields.io/badge/Linux-FCC624?logo=linux&logoColor=black)](https://github.com/XimilalaXiang/DeLive/releases)
[![下載量](https://img.shields.io/github/downloads/XimilalaXiang/DeLive/total?label=下載量&color=orange)](https://github.com/XimilalaXiang/DeLive/releases)
[![Stars](https://img.shields.io/github/stars/XimilalaXiang/DeLive?style=social)](https://github.com/XimilalaXiang/DeLive)
[![文檔](https://img.shields.io/badge/文檔-VitePress-646cff?logo=vitepress&logoColor=white)](https://docs.delive.me/zh/)

</div>

<div align="center">

🌐 **[官方網站](https://delive.me)** · 📖 **[專案文檔](https://docs.delive.me/zh/)** · 📋 **[使用指南](https://docs.delive.me/zh/guide/getting-started)** · ⬇️ **[立即下載](https://github.com/XimilalaXiang/DeLive/releases/latest)**

</div>

DeLive 是一個面向系統音訊的桌面轉錄工作台。它會擷取電腦正在播放的聲音，按所選 Provider 的能力選擇最合適的轉錄鏈路（共支援 14 種 ASR 後端），把會話保存在本機，並在錄製結束後提供完整的 AI 複盤工作台——支援 AI 糾錯、富文本 Markdown 對話、結構化 briefing、會話問答和思維導圖整理。同時支援上傳音訊/影片檔案進行離線轉錄，雲端與本地共 14 種 Provider 均可用於檔案轉錄。

## 示範

中文產品演示，快速了解 DeLive 的核心能力。

<div align="center">

https://github.com/user-attachments/assets/d363c237-e112-4f47-b72e-252aef45e6b4

</div>

**章節**

1. 整體瀏覽
2. 即時轉錄 + 雙語字幕 + 多人辨識
3. AI 摘要 + 思維導圖 + AI 對話 + AI 糾錯
4. 檔案轉錄
5. MCP 呼叫
6. Skill 呼叫

<div align="center">

#

| 即時轉錄 | 字幕懸浮窗 | MCP 整合 |
|:---:|:---:|:---:|
| 14 種 ASR 引擎即時轉錄 | 可拖曳的置頂字幕懸浮窗 | 外部 AI 工具透過 MCP 協定存取 DeLive |
| <img width="300" src="assets/screenshot-live.png" alt="即時轉錄" /> | <img width="300" src="assets/screenshot-caption-overlay.png" alt="字幕懸浮窗" /> | <img width="300" src="assets/screenshot-mcp-integration.png" alt="MCP 整合" /> |

| AI 概覽 | AI 糾錯 | AI 對話 |
|:---:|:---:|:---:|
| 摘要、行動項、關鍵詞與章節 | 直接糾錯 & 先檢測後糾錯，並排對比 | 多執行緒對話，帶引用片段 |
| <img width="300" src="assets/screenshot-ai-overview.png" alt="AI 概覽" /> | <img width="300" src="assets/screenshot-ai-correction.png" alt="AI 糾錯" /> | <img width="300" src="assets/screenshot-ai-chat.png" alt="AI 對話" /> |

#

</div>

## 🎯 核心功能

- **系統音訊擷取** — 網頁影片、直播、會議、課程、Podcast，只要共享系統音訊即可接入
- **14 種 ASR 後端** — Soniox、火山引擎、Groq、矽基流動、Mistral AI、Deepgram、AssemblyAI、ElevenLabs、Gladia、Cloudflare Workers AI、60db、本地 OpenAI-compatible、本地 FunASR / SenseVoice、本地 whisper.cpp
- **檔案轉錄** — 上傳音訊/影片檔案，使用全部 14 種 Provider 轉錄，包括完全本地的 whisper.cpp 與 FunASR / SenseVoice
- **AI 複盤工作台** — 糾錯（直接糾錯 / 先檢測後糾錯）、結構化 briefing、多執行緒對話、問答、思維導圖
- **懸浮字幕窗** — 始終置頂視窗，支援原文 / 翻譯 / 雙語模式
- **Soniox 雙語與發言人辨識** — 即時翻譯、雙語字幕、speaker diarization
- **主題功能** — 將會話歸類到專案容器中
- **本地優先** — 會話、標籤、主題、設定保存在本機；可選 S3/WebDAV 雲端備份
- **開放 API 與 MCP** — 本地 REST API、即時 WebSocket、MCP 伺服器，供 AI Agent 使用
- **多語言介面** — 简体中文、English、한국어
- **跨平台** — Windows、macOS、Linux

> 📖 完整功能介紹：[文檔](https://docs.delive.me/zh/guide/what-is-delive)

## 📥 下載安裝

<div align="center">

[![Windows](https://img.shields.io/badge/Windows-下載-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases/latest)
[![macOS](https://img.shields.io/badge/macOS-下載-000000?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases/latest)
[![Linux](https://img.shields.io/badge/Linux-下載-FCC624?style=for-the-badge&logo=linux&logoColor=black)](https://github.com/XimilalaXiang/DeLive/releases/latest)

</div>

| 平台 | 檔案 |
|------|------|
| Windows | `.exe` 安裝程式、免安裝版 `.exe` |
| macOS | `.dmg`、`.zip`（Intel x64 和 Apple Silicon arm64） |
| Linux | `.AppImage`、`.deb` |

> 🧪 **2.4.0 測試預覽版** — 可下載 [v2.4.0-beta.2 預發布版](https://github.com/XimilalaXiang/DeLive/releases/tag/v2.4.0-beta.2)，或從原始碼建置。此版本暫不包含 React 19、Express 5、TypeScript 7 等大版本升級。

## ✨ 2.4.0 Beta 新功能

- **主程序憑證保險庫** — 雲端 Provider、AI 與雲端備份金鑰只保存在主程序 safeStorage；渲染程序設定與代理測試只傳佔位符或 Provider 標記。
- **長會議效能** — append-only token 熱路徑、批次 UI/字幕更新、工作階段詳情延遲載入、Worker 搜尋與背景自動儲存。
- **壓縮音訊與重連韌性** — 主程序 ffmpeg 解碼、MediaRecorder/PCM 重連緩衝、上游心跳、退避重試與遠端任務續查。
- **AI 複盤升級** — 長文字分塊校正、map-reduce 簡報/思維導圖、檢索式問答、術語表提示與可選跨工作階段 RAG。
- **編輯與匯出流程** — 麥克風混音、工作階段音訊回放、逐段編輯、版本歷史、Copy Markdown、Obsidian 庫匯出，以及 TXT/Markdown/JSON/SRT/VTT/DOCX/PDF 匯出。
- **可信度與測試門檻** — server/MCP 漏洞修復、文件/OpenAPI 漂移檢查、假本地 Provider 錄音 E2E、runtime 二進位校驗與發布工程加固。

## 🔌 支援的 ASR Provider

| Provider | 類型 | 傳輸模式 | 檔案轉錄 | 亮點 |
|----------|------|----------|----------|------|
| **Soniox V6** | 雲端 | 即時串流 | 支援 | token 級即時轉錄、即時翻譯、雙語字幕、多發言人辨識 |
| **火山引擎** | 雲端 | 即時串流 | 支援 | 中文場景友善，內建代理 |
| **ElevenLabs** | 雲端 | 即時串流 | 支援 | Scribe v2 Realtime（標準 / Turbo / Lite），99 種語言 |
| **Mistral AI** | 雲端 | 即時串流 | 支援 | Voxtral Realtime |
| **Gladia** | 雲端 | 即時串流 | 支援 | 即時 Solaria-1；檔案 Solaria-1 / Solaria-3，100+ 種語言 |
| **Deepgram** | 雲端 | 即時串流 | 支援 | Nova-3 / Nova-2 串流 |
| **AssemblyAI** | 雲端 | 即時串流 | 支援 | Universal-3.5 Pro 串流 |
| **60db** | 雲端 | 即時串流 | 支援 | 約 40 種語言（含印度語系與英語混說），可選發言人辨識；檔案走 REST 介面（≤10MB） |
| **Cloudflare Workers AI** | 雲端 | 視窗批次 | 支援 | 基於 Whisper，低成本含免費額度 |
| **矽基流動** | 雲端 | 視窗批次 | 支援 | SenseVoice、TeleSpeech、Qwen Omni |
| **Groq** | 雲端 | 視窗批次 | 支援 | Whisper large-v3-turbo / large-v3 |
| **本地 OpenAI-compatible** | 本地 | 視窗批次 | 支援 | 適配 Ollama 或相容閘道 |
| **本地 FunASR / SenseVoice** | 本地 | 視窗批次 | 支援 | 自建 funasr-server；SenseVoice（情感 + 音訊事件）、Paraformer，無 API 費用 |
| **本地 whisper.cpp** | 本地 | Electron 管理 | 支援 | 全本地運行，DeLive 管理 binary 和模型 |

> 📖 Provider 設定詳情：[API Key 指南](https://docs.delive.me/zh/guide/api-keys) · [Provider 對比](https://docs.delive.me/zh/guide/providers)

## 🚀 快速開始

```bash
git clone https://github.com/XimilalaXiang/DeLive.git
cd DeLive
npm run install:all
npm run dev
```

> 📖 完整開發指南：[環境搭建](https://docs.delive.me/zh/development/setup) · [建置打包](https://docs.delive.me/zh/development/build) · [測試](https://docs.delive.me/zh/development/testing)

## 🏗️ 系統架構

```mermaid
graph TB
    subgraph "桌面殼層"
        EM[Electron 主程序]
        WIN[主視窗]
        CAP[字幕懸浮窗]
        DESK[系統匣 / 快捷鍵 / 自啟動 / 更新]
        SEC[IPC 安全 / SafeStorage / Diagnostics]
    end

    subgraph "渲染層"
        UI[React App]
        STORES[Zustand Stores]
        CFG[Provider 與 Runtime 設定]
        PREV[歷史 / 預覽 / AI 工作台]
    end

    subgraph "編排層"
        ASR[useASR]
        CAPMGR[CaptureManager]
        PROVSESS[ProviderSessionManager]
        CAPBR[CaptionBridge]
    end

    subgraph "擷取管線"
        GDM[getDisplayMedia]
        MR[MediaRecorder<br/>WebM / Opus]
        AP[AudioWorklet<br/>PCM16 16kHz]
    end

    subgraph "Provider 層"
        REG[Provider Registry]
        SON[Soniox]
        VOL[Volcengine]
        ELB[ElevenLabs]
        MIS[Mistral AI]
        GLA[Gladia]
        DPG[Deepgram]
        AAI[AssemblyAI]
        CFL[Cloudflare Workers AI]
        SIL[SiliconFlow]
        GRQ[Groq]
        LOA[Local OpenAI-compatible]
        SDB[60db]
        FUN[FunASR / SenseVoice]
        WCP[whisper.cpp Runtime]
    end

    subgraph "Electron 服務"
        PROXY[內建多 Provider 代理]
        RTM[本地 Runtime 控制器]
    end

    subgraph "持久化"
        REPO[Session Repository]
        IDB[IndexedDB]
        LS[localStorage]
        SAFE[safeStorage]
    end

    UI --> STORES
    UI --> CFG
    UI --> PREV
    UI --> ASR
    ASR --> CAPMGR
    ASR --> PROVSESS
    ASR --> CAPBR
    CAPMGR --> GDM
    GDM --> MR
    GDM --> AP
    PROVSESS --> REG
    REG --> SON & VOL & ELB & MIS & GLA & DPG & AAI & CFL & SIL & GRQ & SDB & LOA & FUN & WCP
    MR --> SON & LOA & FUN
    AP --> VOL & ELB & MIS & GLA & DPG & AAI & CFL & SIL & GRQ & SDB & WCP
    VOL & MIS & DPG & AAI & ELB & GLA & SDB --> PROXY
    WCP --> RTM
    STORES --> REPO
    REPO --> IDB & LS
    CFG --> SAFE
    UI --> EM
    EM --> WIN & CAP & DESK & SEC & PROXY & RTM
    CAPBR --> CAP

    style UI fill:#61dafb,color:#000
    style EM fill:#334155,color:#fff
    style CAP fill:#f472b6,color:#000
    style REG fill:#f59e0b,color:#000
    style PROXY fill:#10b981,color:#fff
    style RTM fill:#0f766e,color:#fff
    style SEC fill:#ef4804,color:#fff
    style SAFE fill:#a855f7,color:#fff
    style IDB fill:#3b82f6,color:#fff
```

> 📖 詳細架構：[架構總覽](https://docs.delive.me/zh/architecture/overview) · [Provider 架構](https://docs.delive.me/zh/architecture/providers) · [Electron IPC](https://docs.delive.me/zh/architecture/electron-ipc) · [資料流](https://docs.delive.me/zh/architecture/data) · [安全](https://docs.delive.me/zh/architecture/security)

## 📁 專案結構

```text
DeLive/
├── electron/          # Electron 主程序、視窗、系統匣、IPC、更新、runtime、Open API 伺服器
├── frontend/          # React 渲染層、Provider、Store、UI 元件、測試
├── shared/            # 共用 TypeScript 契約與代理 helper
├── server/            # 主要用於除錯的獨立代理伺服器
├── mcp/               # MCP 伺服器，供 AI Agent 使用（Claude、Cursor 等）
├── skills/            # Agent Skill 定義
├── scripts/           # 圖示生成、runtime 預置、release notes
├── docs/              # VitePress 文檔站原始碼
├── landing/           # Landing page 原始碼
└── package.json
```

> 📖 完整專案結構：[專案結構](https://docs.delive.me/zh/development/structure)

## 🔧 技術棧

| 層級 | 技術 |
|------|------|
| 桌面應用 | Electron 40 |
| 前端 | React 18.3 + TypeScript 5.6 + Vite 6 |
| 樣式 | Tailwind CSS 3.4 |
| 狀態管理 | Zustand 4.5 |
| 測試 | Vitest 4（491 測試 / 86 檔案） |
| 持久化 | IndexedDB、localStorage、Electron safeStorage |
| 打包 | electron-builder + GitHub Actions |

## 🌐 開放 API 與 MCP

DeLive 透過本地 REST API、即時 WebSocket 和 MCP 伺服器對外開放轉錄資料——預設關閉，可選 Bearer Token 驗證。

> 📖 完整 API 參考：[REST](https://docs.delive.me/zh/api/rest) · [WebSocket](https://docs.delive.me/zh/api/websocket) · [MCP 伺服器](https://docs.delive.me/zh/api/mcp) · [驗證](https://docs.delive.me/zh/api/authentication) · [Agent Skill](https://docs.delive.me/zh/api/agent-skill)

## ⚠️ 注意事項

- **系統需求**：Windows 10+、macOS 13+、或具備 PulseAudio loopback 的 Linux。
- **Provider 代理**內建在 Electron 中，正常桌面使用無需單獨後端。
- **系統匣行為**：關閉主視窗預設隱藏到系統匣。
- **自動更新**：支援 Windows、macOS 和 Linux AppImage。

### 🛡️ Windows SmartScreen 提示

首次執行時 Windows 可能彈出 SmartScreen 警告。點選 **更多資訊** → **仍要執行**。

## 📄 授權

Apache License 2.0

## 🙏 致謝

- [BiBi-Keyboard](https://github.com/BryceWG/BiBi-Keyboard) — 多 Provider 架構靈感
- [字節跳動](https://www.bytedance.com) — 火山引擎語音辨識服務與飛書 AI 校園挑戰賽支持
- [LINUX.DO](https://linux.do) 社群 — 在這裡學到了很多，感謝社群一直以來的慷慨幫助與支持

---

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=XimilalaXiang/DeLive&type=date&legend=top-left)](https://www.star-history.com/#XimilalaXiang/DeLive&type=date&legend=top-left)

**Made by [XimilalaXiang](https://github.com/XimilalaXiang)**

</div>
