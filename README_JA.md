<div align="center">

<img src="assets/header.png" width="100%" alt="DeLive Banner" />

---

システム音声キャプチャ | 14 種の ASR プロバイダー | ローカルファーストの AI 振り返りワークスペース

[English](./README.md) | [简体中文](./README_ZH.md) | [繁體中文](./README_TW.md) | 日本語

> アプリ UI は 中文 / English / 한국어 に対応しています。日本語はドキュメントのみです。

[![バージョン](https://img.shields.io/github/v/release/XimilalaXiang/DeLive?label=バージョン&color=blue)](https://github.com/XimilalaXiang/DeLive/releases)
[![ライセンス](https://img.shields.io/github/license/XimilalaXiang/DeLive?label=ライセンス&color=green)](https://github.com/XimilalaXiang/DeLive/blob/main/LICENSE)
[![Platform](https://img.shields.io/badge/Windows-0078D6?logo=windows&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases)
[![Platform](https://img.shields.io/badge/macOS-000000?logo=apple&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases)
[![Platform](https://img.shields.io/badge/Linux-FCC624?logo=linux&logoColor=black)](https://github.com/XimilalaXiang/DeLive/releases)
[![ダウンロード](https://img.shields.io/github/downloads/XimilalaXiang/DeLive/total?label=ダウンロード&color=orange)](https://github.com/XimilalaXiang/DeLive/releases)
[![Stars](https://img.shields.io/github/stars/XimilalaXiang/DeLive?style=social)](https://github.com/XimilalaXiang/DeLive)
[![ドキュメント](https://img.shields.io/badge/ドキュメント-VitePress-646cff?logo=vitepress&logoColor=white)](https://docs.delive.me/)

</div>

<div align="center">

🌐 **[公式サイト](https://delive.me)** · 📖 **[ドキュメント](https://docs.delive.me/)** · 📋 **[はじめる](https://docs.delive.me/guide/getting-started)** · ⬇️ **[ダウンロード](https://github.com/XimilalaXiang/DeLive/releases/latest)**

</div>

DeLive は、PC で再生中のシステム音声をそのまま取り込み、リアルタイムで文字起こしできるデスクトップアプリです。14 種の ASR プロバイダーに対応し、セッション、タグ、トピック、設定はローカルに保存されます。録音後は AI による校正、要約、Q&A、Markdown チャット、マインドマップで内容を整理できます。音声・動画ファイルのアップロード文字起こしにも対応し、クラウド・ローカルを問わず全 14 種のプロバイダーを利用できます。

## デモ

中国語の製品デモで、DeLive のコア機能を素早く把握できます。

<div align="center">

https://github.com/user-attachments/assets/d363c237-e112-4f47-b72e-252aef45e6b4

</div>

**章立て**

1. 全体のざっくり紹介
2. リアルタイム文字起こし + 二言語字幕 + 話者識別
3. AI 要約 + マインドマップ + AI チャット + AI 校正
4. ファイル文字起こし
5. MCP 連携
6. Skill 呼び出し

<div align="center">

#

| リアルタイム文字起こし | 字幕オーバーレイ | MCP 連携 |
|:---:|:---:|:---:|
| 14 種の ASR プロバイダーに対応 | ドラッグできる常時前面の字幕ウィンドウ | 外部 AI ツールから MCP 経由で利用 |
| <img width="300" src="assets/screenshot-live.png" alt="リアルタイム文字起こし" /> | <img width="300" src="assets/screenshot-caption-overlay.png" alt="字幕オーバーレイ" /> | <img width="300" src="assets/screenshot-mcp-integration.png" alt="MCP 連携" /> |

| AI 概要 | AI 校正 | AI チャット |
|:---:|:---:|:---:|
| 要約、アクション項目、キーワード、チャプター | クイック修正 / 確認して修正、差分表示 | 引用付きのマルチスレッド会話 |
| <img width="300" src="assets/screenshot-ai-overview.png" alt="AI 概要" /> | <img width="300" src="assets/screenshot-ai-correction.png" alt="AI 校正" /> | <img width="300" src="assets/screenshot-ai-chat.png" alt="AI チャット" /> |

#

</div>

## 🎯 主な機能

- **システム音声キャプチャ** — ブラウザ動画、ライブ配信、会議、講義、ポッドキャストなど、PC で再生中の音声を取り込み
- **14 種の ASR プロバイダー** — Soniox、Volcengine、Groq、SiliconFlow、Mistral AI、Deepgram、AssemblyAI、ElevenLabs、Gladia、Cloudflare Workers AI、60db、ローカル OpenAI 互換、ローカル FunASR / SenseVoice、ローカル whisper.cpp
- **ファイル文字起こし** — 音声・動画ファイルをアップロードし、全 14 種のプロバイダーで文字起こし（完全ローカルの whisper.cpp や FunASR / SenseVoice を含む）
- **AI 振り返りワークスペース** — 校正（クイック修正 / 確認して修正）、要約、Q&A、チャット、マインドマップ
- **字幕オーバーレイ** — 常時前面表示、原文 / 翻訳 / 二言語表示に対応
- **Soniox の二言語・話者分離** — リアルタイム翻訳、二言語字幕、話者分離
- **トピック管理** — セッションをプロジェクト単位で整理
- **ローカルファースト** — セッション、タグ、トピック、設定をローカル保存。S3/WebDAV バックアップは任意
- **Open API & MCP** — ローカル REST API、リアルタイム WebSocket、AI エージェント向け MCP サーバー
- **多言語 UI** — English、简体中文、한국어
- **クロスプラットフォーム** — Windows、macOS、Linux

> 📖 機能の詳細：[ドキュメント](https://docs.delive.me/guide/what-is-delive)

## 📥 ダウンロード

<div align="center">

[![Windows](https://img.shields.io/badge/Windows-ダウンロード-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases/latest)
[![macOS](https://img.shields.io/badge/macOS-ダウンロード-000000?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/XimilalaXiang/DeLive/releases/latest)
[![Linux](https://img.shields.io/badge/Linux-ダウンロード-FCC624?style=for-the-badge&logo=linux&logoColor=black)](https://github.com/XimilalaXiang/DeLive/releases/latest)

</div>

| プラットフォーム | ファイル |
|------------------|----------|
| Windows | `.exe` インストーラー、ポータブル `.exe` |
| macOS | `.dmg`、`.zip`（Intel x64 / Apple Silicon arm64） |
| Linux | `.AppImage`、`.deb` |

> 🧪 **2.4.0 ベータプレビュー** — [v2.4.0-beta.4 プレリリース](https://github.com/XimilalaXiang/DeLive/releases/tag/v2.4.0-beta.4) を試すか、ソースからビルドしてください。React 19 / Express 5 / TypeScript 7 などのメジャーアップグレードは含まれていません。

## ✨ 2.4.0 Beta の新機能

- **メインプロセスの資格情報 Vault** — クラウド Provider、AI、クラウドバックアップのキーはメインプロセスの safeStorage に保存し、レンダラーの設定とプロキシテストにはプレースホルダーまたは Provider マーカーだけを渡します。
- **長時間セッションのパフォーマンス** — append-only token ホットパス、UI/字幕のバッチ更新、セッション詳細の遅延読み込み、Worker 検索、バックグラウンド自動保存。
- **圧縮音声と再接続の耐性** — メインプロセスでの ffmpeg デコード、MediaRecorder/PCM 再接続バッファ、上流ハートビート、再試行バックオフ、リモートジョブの再開。
- **AI レビュー機能の強化** — 長文の分割校正、map-reduce によるブリーフィングとマインドマップ、検索ベースの Q&A、用語集プロンプト、オプションのセッション横断 RAG。
- **編集とエクスポート** — マイクミキシング、セッション音声再生、セグメント編集、リビジョン履歴、Copy Markdown、Obsidian Vault への保存、TXT/Markdown/JSON/SRT/VTT/DOCX/PDF エクスポート。
- **信頼性とテストゲート** — server/MCP の監査指摘修正、ドキュメント/OpenAPI のドリフト検査、ローカル Provider を使ったライブ風 E2E、runtime バイナリ検証、リリース工程の強化。

## 🔌 対応 ASR プロバイダー

| プロバイダー | 種別 | 転送方式 | ファイル文字起こし | 特長 |
|-------------|------|----------|--------------------|------|
| **Soniox V6** | クラウド | リアルタイムストリーミング | 対応 | トークン単位の文字起こし、リアルタイム翻訳、二言語字幕、話者分離 |
| **Volcengine** | クラウド | リアルタイムストリーミング | 対応 | 中国語に強く、組み込みプロキシに対応 |
| **ElevenLabs** | クラウド | リアルタイムストリーミング | 対応 | Scribe v2 Realtime（Standard / Turbo / Lite）、99 言語 |
| **Mistral AI** | クラウド | リアルタイムストリーミング | 対応 | Voxtral Realtime |
| **Gladia** | クラウド | リアルタイムストリーミング | 対応 | ライブ Solaria-1；ファイル Solaria-1 / Solaria-3、100+ 言語 |
| **Deepgram** | クラウド | リアルタイムストリーミング | 対応 | Nova-3 / Nova-2 ストリーミング |
| **AssemblyAI** | クラウド | リアルタイムストリーミング | 対応 | Universal-3.5 Pro ストリーミング |
| **60db** | クラウド | リアルタイムストリーミング | 対応 | 約 40 言語（インド系言語と英語の混在に対応）、話者分離は任意；ファイルは REST（10 MB まで） |
| **Cloudflare Workers AI** | クラウド | ウィンドウバッチ | 対応 | Whisper ベース、低コストで無料枠あり |
| **SiliconFlow** | クラウド | ウィンドウバッチ | 対応 | SenseVoice、TeleSpeech、Qwen Omni |
| **Groq** | クラウド | ウィンドウバッチ | 対応 | Whisper large-v3-turbo / large-v3 |
| **ローカル OpenAI 互換** | ローカル | ウィンドウバッチ | 対応 | Ollama や互換ゲートウェイに対応 |
| **ローカル FunASR / SenseVoice** | ローカル | ウィンドウバッチ | 対応 | セルフホストの funasr-server。SenseVoice（感情・音響イベント）、Paraformer、API 費用なし |
| **ローカル whisper.cpp** | ローカル | Electron 管理 | 対応 | 完全ローカル動作。DeLive がバイナリとモデルを管理 |

> 📖 プロバイダー設定：[API Key ガイド](https://docs.delive.me/guide/api-keys) · [プロバイダー比較](https://docs.delive.me/guide/providers)

## 🚀 クイックスタート

```bash
git clone https://github.com/XimilalaXiang/DeLive.git
cd DeLive
npm run install:all
npm run dev
```

> 📖 開発ガイド：[セットアップ](https://docs.delive.me/development/setup) · [ビルド](https://docs.delive.me/development/build) · [テスト](https://docs.delive.me/development/testing)

## 🏗️ システム構成

```mermaid
graph TB
    subgraph "デスクトップシェル"
        EM[Electron メインプロセス]
        WIN[メインウィンドウ]
        CAP[字幕オーバーレイ]
        DESK[トレイ / ショートカット / 自動起動 / アップデート]
        SEC[IPC セキュリティ / SafeStorage / Diagnostics]
    end

    subgraph "レンダラー"
        UI[React App]
        STORES[Zustand Stores]
        CFG[プロバイダー・ランタイム設定]
        PREV[履歴 / プレビュー / AI ワークスペース]
    end

    subgraph "オーケストレーション"
        ASR[useASR]
        CAPMGR[CaptureManager]
        PROVSESS[ProviderSessionManager]
        CAPBR[CaptionBridge]
    end

    subgraph "キャプチャパイプライン"
        GDM[getDisplayMedia]
        MR[MediaRecorder<br/>WebM / Opus]
        AP[AudioWorklet<br/>PCM16 16kHz]
    end

    subgraph "プロバイダー層"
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
        LOA[ローカル OpenAI 互換]
        SDB[60db]
        FUN[FunASR / SenseVoice]
        WCP[whisper.cpp Runtime]
    end

    subgraph "Electron サービス"
        PROXY[組み込みマルチプロバイダープロキシ]
        RTM[ローカルランタイムコントローラー]
    end

    subgraph "永続化"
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

> 📖 構成の詳細：[概要](https://docs.delive.me/architecture/overview) · [プロバイダー](https://docs.delive.me/architecture/providers) · [Electron IPC](https://docs.delive.me/architecture/electron-ipc) · [データフロー](https://docs.delive.me/architecture/data) · [セキュリティ](https://docs.delive.me/architecture/security)

## 📁 プロジェクト構成

```text
DeLive/
├── electron/          # Electron メインプロセス、ウィンドウ、トレイ、IPC、アップデート、ランタイム、Open API サーバー
├── frontend/          # React レンダラー、プロバイダー、Store、UI コンポーネント、テスト
├── shared/            # 共有 TypeScript 契約とプロキシヘルパー
├── server/            # デバッグ用スタンドアロンプロキシサーバー
├── mcp/               # AI エージェント向け MCP サーバー（Claude、Cursor など）
├── skills/            # エージェントスキル定義
├── scripts/           # アイコン生成、ランタイム準備、リリースノート
├── docs/              # VitePress ドキュメントサイトのソース
├── landing/           # ランディングページのソース
└── package.json
```

> 📖 プロジェクト構成の詳細：[プロジェクト構成](https://docs.delive.me/development/structure)

## 🔧 技術スタック

| レイヤー | 技術 |
|----------|------|
| デスクトップアプリ | Electron 40 |
| フロントエンド | React 18.3 + TypeScript 5.6 + Vite 6 |
| スタイリング | Tailwind CSS 3.4 |
| 状態管理 | Zustand 4.5 |
| テスト | Vitest 4（495 テスト / 88 ファイル） |
| 永続化 | IndexedDB、localStorage、Electron safeStorage |
| パッケージング | electron-builder + GitHub Actions |

## 🌐 Open API & MCP

DeLive は、ローカル REST API、リアルタイム WebSocket、MCP サーバーを通じて文字起こしデータを外部ツールから利用できます。これらはデフォルトで無効で、必要に応じて Bearer Token 認証を設定できます。

> 📖 API リファレンス：[REST](https://docs.delive.me/api/rest) · [WebSocket](https://docs.delive.me/api/websocket) · [MCP サーバー](https://docs.delive.me/api/mcp) · [認証](https://docs.delive.me/api/authentication) · [Agent Skill](https://docs.delive.me/api/agent-skill)

## ⚠️ 注意事項

- **システム要件**：Windows 10+、macOS 13+、または PulseAudio loopback 対応の Linux。
- **プロバイダープロキシ**は Electron に組み込まれているため、通常利用では別途バックエンドを起動する必要はありません。
- **トレイ動作**：メインウィンドウを閉じると、アプリは終了せずトレイに隠れます。
- **自動更新**：Windows、macOS、Linux AppImage に対応しています。

### 🛡️ Windows SmartScreen の警告

初回起動時に SmartScreen の警告が表示される場合があります。**詳細情報** → **実行** をクリックしてください。

## 📄 ライセンス

Apache License 2.0

## 🙏 謝辞

- [BiBi-Keyboard](https://github.com/BryceWG/BiBi-Keyboard) — マルチプロバイダー構成の着想
- [ByteDance](https://www.bytedance.com) — Volcengine 音声認識サービスと Lark AI Campus Challenge のサポート
- [LINUX.DO](https://linux.do) コミュニティ — 多くの学びと温かいサポートをいただきました

---

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=XimilalaXiang/DeLive&type=date&legend=top-left)](https://www.star-history.com/#XimilalaXiang/DeLive&type=date&legend=top-left)

**Made by [XimilalaXiang](https://github.com/XimilalaXiang)**

</div>
