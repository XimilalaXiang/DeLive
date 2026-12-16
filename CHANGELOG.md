# Changelog / 更新日志

All notable changes to this project will be documented in this file.

本文件记录项目的所有重要更改。

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.4.0-beta.4] - 2026-12-16

### 🧪 Beta preview / 测试预览版

This is a follow-up **beta preview** release (`2.4.0-beta.4`) improving the live recording feedback. Stable users on `latest.yml` / non-prerelease channels will **not** receive this update automatically.

此为后续 **测试预览版**（`2.4.0-beta.4`），改进实时录制反馈。使用稳定版更新通道（`latest.yml` / 非预发布）的用户**不会**自动收到此更新。

### Changed / 优化
- 🎚️ **Live input meter redesign** — the frequency spectrum that collapsed into a fixed left-heavy slope is replaced by a scrolling RMS amplitude history with attack/release smoothing, centered bars, theme-aware color, responsive bar density, a silent baseline, and an accessible label
- 🎚️ **实时输入条重做** — 原本因低频聚集而塌成固定斜坡的频谱条改为滚动 RMS 音量历史，加入起音/释放平滑、居中柱形、主题色、响应式柱密度、静音基线以及无障碍标签
- ⏱️ **Recording timer** — the live status row now shows elapsed recording time, including while reconnecting
- ⏱️ **录制计时** — 实时状态行现在显示录制已用时间，重连期间也会保留显示
- 🧪 **Tests** — add RMS meter tests
- 🧪 **测试** — 增加 RMS 音量条计算测试

---

## [2.4.0-beta.3] - 2026-12-16

### 🧪 Beta preview / 测试预览版

This is a follow-up **beta preview** release (`2.4.0-beta.3`) fixing credential field rendering in settings. Stable users on `latest.yml` / non-prerelease channels will **not** receive this update automatically.

此为后续 **测试预览版**（`2.4.0-beta.3`），修复设置页凭据字段显示。使用稳定版更新通道（`latest.yml` / 非预发布）的用户**不会**自动收到此更新。

### Fixed / 修复
- 🔐 **Credential fields no longer expose `{{SAFE_STORAGE}}`** — provider, AI, and cloud-backup settings show a masked value instead of the raw vault placeholder, while preserving the stored vault reference when the field is left unchanged
- 🔐 **凭据字段不再显示 `{{SAFE_STORAGE}}`** — Provider、AI 与云备份设置改为显示掩码值，未修改字段时保存仍保留 vault 占位符引用
- 🧪 **Tests** — add provider form masking tests
- 🧪 **测试** — 增加 Provider 表单掩码测试

---

## [2.4.0-beta.2] - 2026-12-16

### 🧪 Beta preview / 测试预览版

This is a follow-up **beta preview** release (`2.4.0-beta.2`) focused on the review export menu layout. Stable users on `latest.yml` / non-prerelease channels will **not** receive this update automatically.

此为后续 **测试预览版**（`2.4.0-beta.2`），集中修复回顾页导出菜单布局。使用稳定版更新通道（`latest.yml` / 非预发布）的用户**不会**自动收到此更新。

### Fixed / 修复
- 📐 **Export menu layout** — the review header export button and every dropdown action stay on one line in narrow panes; the menu is wider for the Obsidian vault action
- 📐 **导出菜单布局** — 窄面板下回顾页标题栏导出按钮与所有下拉项保持单行显示；菜单加宽以容纳 Obsidian 库操作
- 🧾 **Release notes generator** — Linux AppImage (`x86_64`) and deb (`amd64`) artifacts are now linked in generated release notes
- 🧾 **发布说明生成器** — 生成的发布说明现在会链接 Linux AppImage（`x86_64`）与 deb（`amd64`）产物

---

## [2.4.0-beta.1] - 2026-12-16

### 🧪 Beta preview / 测试预览版

This is a **beta preview** release (`2.4.0-beta.1`). Stable users on `latest.yml` / non-prerelease channels will **not** receive this update automatically.

此为 **测试预览版**（`2.4.0-beta.1`）。使用稳定版更新通道（`latest.yml` / 非预发布）的用户**不会**自动收到此更新。

### Security / 安全
- 🔐 **Main-process credential vault** — cloud provider, AI, cloud-backup, and legacy keys stay in main-process safeStorage; renderer settings carry only `{{SAFE_STORAGE}}` placeholders, and allowlisted HTTP headers / WS proxy markers / the Soniox first-frame relay inject the real secret
- 🔐 **主进程凭据保险库** — 云端 Provider、AI、云备份和 legacy key 只保存在主进程 safeStorage；renderer 设置只保留 `{{SAFE_STORAGE}}` 占位符，通过白名单 HTTP Header、WS 代理标记和 Soniox 首帧 Relay 注入真实密钥
- 🧱 **Credential read surface narrowed** — `safeStorageGet` refuses vault-managed provider, AI, cloud-backup, and legacy keys; Volc file requests resolve appKey/accessKey per header; proxy tests no longer put credentials in URLs
- 🧱 **收紧凭据读取面** — `safeStorageGet` 拒绝返回 vault 管理的 Provider、AI、云备份和 legacy key；Volc 文件请求按 Header 解析 appKey/accessKey；代理测试不再把密钥放进 URL
- 🛡️ **IPC, sandbox, fuses and CSP hardening** — trusted-sender wrapper + static check, renderer sandbox, permission restrictions, fuses in afterPack, and narrower CSP sources
- 🛡️ **IPC、sandbox、fuses 与 CSP 加固** — 统一 trusted-sender 包装与静态检查、renderer sandbox、权限收敛、afterPack 应用 fuses、CSP 来源收紧
- 🧾 **Dependency audit gate and patches** — server/MCP audit findings fixed; `audit:prod` now covers root, frontend, server, and mcp; Dependabot limited to monthly minor/patch groups
- 🧾 **依赖审计门禁与补丁** — 修复 server/MCP 审计问题；`audit:prod` 覆盖 root、frontend、server、mcp；Dependabot 改为每月 minor/patch 分组

### Performance / 性能
- ⚡ **Long-session transcript hot path** — append-only final token buffer, per-frame token event merging, batched React updates, incremental caption IPC, and a worker-backed session search index
- ⚡ **长会话转录热路径** — final token append-only 缓冲、按帧合并 token 事件、批量 React 更新、增量字幕 IPC、Worker 会话搜索索引
- 🗂️ **Session summary/detail split** — startup reads lightweight summaries and lazily hydrates full transcripts from IndexedDB (schema v5)
- 🗂️ **会话 summary/detail 拆分** — 启动读取轻量摘要，打开回顾/导出/API 详情时再从 IndexedDB 懒加载完整转录（schema v5）
- 🎧 **Compressed audio and reconnect resilience** — bundled ffmpeg decodes large compressed files in the main process; WAV has a streaming decoder; MediaRecorder and PCM16 reconnect buffers retain audio across disconnects
- 🎧 **压缩音频与重连韧性** — 主进程内置 ffmpeg 解码大压缩文件；WAV 支持流式解码；MediaRecorder 与 PCM16 重连缓冲保留断线期间音频
- 🛰️ **Remote job recovery** — Soniox, Gladia, and AssemblyAI file jobs resume from persisted remote IDs; upstream WebSocket heartbeats and retry backoff improve reconnect behavior
- 🛰️ **远程任务恢复** — Soniox、Gladia、AssemblyAI 文件任务可凭持久化远端 ID 续查；上游 WebSocket 心跳与退避重试改善重连
- 💾 **Autosave and storage health** — 3s debounce + 10s max wait, storage quota diagnostics, write failure UI, and final transcript flush before completion
- 💾 **自动保存与存储健康** — 3s 去抖 + 10s 最大等待、存储配额诊断、写入失败提示，以及完成前 flush 最后一段转录

### AI / AI 能力
- 🧠 **Long-transcript AI** — map-reduce briefing and mind maps, retrieval-based Q&A, chunked correction/detection with whitespace-preserving boundaries, glossary prompts, and optional cross-session RAG
- 🧠 **长文本 AI** — map-reduce 简报与思维导图、检索式问答、保留空白边界的分块纠错/检测、术语表提示与可选跨会话 RAG
- 💬 **AI review workflows** — multi-thread chat with citations, structured briefing, AI correction review mode, and provider health / first-run setup checklist
- 💬 **AI 复盘工作流** — 带引用的多线程对话、结构化简报、AI 纠错审阅模式、Provider 健康面板与首次配置清单

### Workflow / 工作流
- 🎙️ **Audio and editing** — optional microphone mixing, session audio persistence/playback, segment editing, transcript revision history, and model/audio profile improvements
- 🎙️ **音频与编辑** — 可选麦克风混音、会话音频持久化/回放、逐段编辑、转录版本历史，以及模型/音频配置改进
- 📤 **Exports and integrations** — TXT, Markdown, JSON, SRT, VTT, DOCX, PDF, Copy Markdown, Obsidian vault export, completion webhook, and MCP `list_sessions` / `export_session`
- 📤 **导出与集成** — TXT、Markdown、JSON、SRT、VTT、DOCX、PDF、Copy Markdown、Obsidian 库导出、完成 Webhook，以及 MCP `list_sessions` / `export_session`
- ♿ **UI and i18n** — localized dialogs, accessible focus traps, aria labels/live regions, WCAG AA theme contrast, local-date handling, and Korean/Japanese/Traditional Chinese coverage improvements
- ♿ **界面与 i18n** — 对话框本地化、可访问焦点陷阱、aria 标签/实时区域、WCAG AA 主题对比度、本地日期处理，以及韩语/日语/繁体中文覆盖改进

### Engineering / 工程
- 🧪 **Tests and E2E** — 491 Vitest tests across 86 files, coverage thresholds, provider registry contract tests, docs/OpenAPI drift checks, and Electron Playwright E2E covering decode, review, exports, and a fake local ASR provider live flow
- 🧪 **测试与 E2E** — 86 个文件 491 个 Vitest 测试、覆盖率阈值、Provider registry 契约测试、文档/OpenAPI 漂移检查，以及覆盖解码、回顾、导出和假本地 ASR Provider 实时流程的 Electron Playwright E2E
- 🧰 **Release and repository hygiene** — signing/notarization hooks, checksums, SLSA provenance, draft releases, release verification script, dead-code cleanup, large-file splits, community files, and asset governance
- 🧰 **发布与仓库治理** — 签名/公证 hooks、校验和、SLSA provenance、draft release、发布验证脚本、死代码清理、大文件拆分、社区文件与资产治理

---

## [2.3.1] - 2026-12-15

### Changed / 变更
- 🎙️ **Soniox STT v6** — the default real-time model is now `stt-rt-v6` and the async model `stt-async-v6`; Soniox STT v6 (2026-11-03, fully API-compatible with v5) brings higher accuracy, better translation and speaker diarization
- 🎙️ **Soniox STT v6** — 实时默认模型改为 `stt-rt-v6`，异步模型改为 `stt-async-v6`；Soniox STT v6（2026-11-03 发布，与 v5 API 完全兼容）带来更高准确率、翻译与说话人分离改进

---

## [2.3.0] - 2026-12-15

### Security / 安全
- 🔒 **Local server is localhost-only** — the proxy and Open API now listen on `127.0.0.1` (and `::1`) instead of every network interface, and requests with a non-local `Host` header are refused (DNS rebinding)
- 🔒 **本地服务仅限本机** — 代理和 Open API 改为只监听 `127.0.0.1`（及 `::1`），不再对局域网开放；`Host` 头不是本机的请求一律拒绝（防 DNS rebinding）
- 🔑 **Open API token is required** — an empty token no longer means "no auth"; enabling the API (or starting with it enabled and no token) generates a random token. Copy it into your MCP / script configuration
- 🔑 **Open API 必须使用令牌** — 令牌为空不再表示不鉴权；开启 API（或以开启且无令牌的状态启动）时会自动生成随机令牌，请复制到 MCP / 脚本配置中
- 🙈 **No transcript text in diagnostics** — proxy logs record only the length of recognized text, so exported diagnostics no longer contain meeting content
- 🙈 **诊断日志不含转录内容** — 代理日志只记录识别文本的长度，导出的诊断文件不再包含会议内容
- 🔐 **Safe Storage secrets stay encrypted** — saving settings no longer writes decrypted API keys back to localStorage / IndexedDB; all credential fields are redacted at the persistence boundary, and Volc `appKey`/`accessKey` plus Cloudflare `apiToken` now migrate to Safe Storage
- 🔐 **Safe Storage 密钥不再明文回写** — 保存设置不再把已解密的 API Key 写回 localStorage / IndexedDB；持久化边界统一脱敏，Volc `appKey`/`accessKey` 与 Cloudflare `apiToken` 也纳入 Safe Storage 迁移
- 🛡️ **Strict navigation and IPC sender checks** — external links are limited to http/https, in-app navigation only reaches the app's own `index.html`, and IPC calls validate their sender frame
- 🛡️ **收紧导航与 IPC 来源校验** — 外链仅限 http/https，站内导航仅允许应用自己的 `index.html`，IPC 调用增加 senderFrame 校验
- 🌐 **Standalone proxy server binds to localhost** — the standalone development server now listens on 127.0.0.1 only and rejects non-local Host headers and web origins
- 🌐 **独立代理服务仅绑定本机** — 独立调试服务器改为只监听 127.0.0.1，并拒绝非本机 Host 头与网页来源

### Fixed / 修复
- 📡 **`/ws/live` works again** — the proxy closed every `/ws/live` connection before the Open API could accept it; web-page origins are now refused on it and on the provider proxies
- 📡 **`/ws/live` 可以连接了** — 之前代理会在 Open API 接手前关闭所有 `/ws/live` 连接；现在该接口和各 Provider 代理都会拒绝来自网页的连接
- 🔀 **Concurrent Open API requests** — parallel requests (e.g. from MCP tools) no longer receive each other's data or time out with 404
- 🔀 **Open API 并发请求** — 并行请求（如 MCP 工具同时调用）不再拿到彼此的数据或超时返回 404
- 💾 **Autosave during continuous audio** — the recording is saved at least every 10 seconds even when transcript events never pause, so crash recovery no longer loses everything since the last pause
- 💾 **连续音频时的自动保存** — 即使转录事件一直不停，也至少每 10 秒保存一次，崩溃恢复不再丢失上次停顿之后的全部内容
- 📁 **whisper.cpp file transcription (#26)** — file jobs no longer ask for an API Key; the local runtime is started, the file is decoded to 16 kHz mono WAV and sent to whisper-server `/inference` (auto language detection unless a hint is set)
- 📁 **whisper.cpp 文件转录 (#26)** — 不再要求 API Key；启动本地 runtime，将文件解码为 16 kHz 单声道 WAV 后发送到 whisper-server `/inference`（未设置语言提示时自动识别语言）
- 🔀 **No more Soniox fallback (#17)** — providers without a file-transcription implementation are no longer listed or silently routed to Soniox; 60db file transcription now uses its own REST `/stt` API (files up to 10 MB)
- 🔀 **去掉 Soniox 兜底 (#17)** — 没有文件转录实现的服务不再显示，也不会被悄悄转给 Soniox；60db 文件转录改走它自己的 REST `/stt` 接口（单文件最大 10MB）
- ⚠️ **Visible config errors** — missing credentials on the file transcription page now show as a failed job instead of doing nothing
- ⚠️ **配置错误可见** — 文件转录缺少配置时会显示为失败任务，而不是没有任何反应
- 🧩 **FunASR / SenseVoice (#10)** — removed the `paraformer-en` model that funasr-server rejects (saved configs fall back to `sensevoice`); start command now mentions `--device cpu` / `mps`; local services without CORS headers now work in dev mode too
- 🧩 **FunASR / SenseVoice (#10)** — 移除 funasr-server 不支持的 `paraformer-en`（已保存的配置回退到 `sensevoice`）；启动命令补充 `--device cpu` / `mps`；开发模式下无 CORS 头的本地服务也能连接
- 🔌 **Proxy port exhaustion (#16)** — if ports 23456–23460 are all taken the proxy uses a free system port, and the main window opens even if the proxy cannot start
- 🔌 **代理端口耗尽 (#16)** — 23456–23460 全被占用时改用系统分配的空闲端口；代理无法启动时主窗口仍会打开
- ⏹️ **Windowed-batch stop no longer loses the last segment** — disconnect waits for the in-flight transcription and its final pass before resolving, so the last words are saved to the session
- ⏹️ **窗口式批处理停止不再丢最后一段** — disconnect 会等待在途转写及其 final pass 完成后才返回，最后一段文本能正常写入会话
- 🪵 **Caption debug logging off the hot path** — debug file logging is opt-in (`DELIVE_CAPTION_DEBUG=1`), asynchronous and capped at 5 MB; the caption window is re-shown/topmosted only when needed
- 🪵 **字幕调试日志离开热路径** — 调试文件日志改为 opt-in（`DELIVE_CAPTION_DEBUG=1`）、异步写入并限制 5MB；字幕窗口仅在需要时重新置顶
- 🌐 **Gladia session init honors HTTPS_PROXY** — HTTP session creation now uses an HTTP request that honors the proxy agent instead of fetch's ignored `agent` option
- 🌐 **Gladia 会话初始化走 HTTPS_PROXY** — HTTP 会话创建改用支持代理 agent 的 HTTP 请求，不再使用 fetch 不认的 `agent` 选项
- 🔗 **OpenAI-compatible base URLs ending in /v1 work** — LocalOpenAI / SenseVoice no longer build `/v1/v1/audio/transcriptions`, and local file transcription falls back to the executor's default base URL
- 🔗 **兼容带 /v1 的 OpenAI 风格 base URL** — LocalOpenAI / SenseVoice 不再拼出 `/v1/v1/audio/transcriptions`；本地文件转录会回退到执行器的默认地址
- ⚙️ **whisper.cpp runtime stop and readiness fixes** — stopping no longer leaves a stale “process exited” error, and a port held by another service cannot mark a dead child as running
- ⚙️ **whisper.cpp runtime 停止与就绪判定修复** — 主动停止不再残留“进程已退出”错误；端口被其他服务占用时不会把已退出子进程标为 running
- 📄 **Open API pagination validation** — invalid limit/offset return 400, and malformed session id encoding returns 400 instead of 500
- 📄 **Open API 分页校验** — 非法 limit/offset 返回 400；非法 session id 编码返回 400 而不是 500
- 🔌 **MCP unreachable-server message** — connection refused is detected via `error.cause.code`, so the intended hint is shown
- 🔌 **MCP 无法连接提示** — 通过 `error.cause.code` 识别 ECONNREFUSED，正确显示提示
- 💬 **AI streaming robustness** — trailing SSE buffers are flushed, aborts surface instead of leaving Q&A pending, and detection/correction streaming gains a 120-second timeout
- 💬 **AI 流式健壮性** — flush 残留 SSE buffer，abort 不再让问答永久 pending，detect/校正流增加 120 秒超时
- 📝 **Clickable Markdown links** — links in AI answers now open in the browser
- 📝 **Markdown 链接可点击** — AI 回复里的链接现在可以正常打开
- 🧱 **Local path checks hardened** — path-prefix checks include separators, and `isPathAllowed` resolves symlinks and Windows case
- 🧱 **本地路径检查加固** — 路径前缀判断带上分隔符，`isPathAllowed` 处理符号链接与 Windows 大小写

---

## [2.3.0-beta.2] - 2026-09-21

### 🧪 Beta preview / 测试预览版

This is a **beta preview** release (`2.3.0-beta.2`). Stable users on `latest.yml` / non-prerelease channels will **not** receive this update automatically.

此为 **测试预览版**（`2.3.0-beta.2`）。使用稳定版更新通道（`latest.yml` / 非预发布）的用户**不会**自动收到此更新。

### Changed / 变更
- 🎙️ **AssemblyAI labels** — UI and docs now show **Universal-3.5 Pro**; streaming API model id remains `u3-rt-pro`
- 🎙️ **AssemblyAI 文案** — 界面与文档显示 **Universal-3.5 Pro**；流式 API 模型 ID 仍为 `u3-rt-pro`
- ⚡ **ElevenLabs realtime models** — optional **Scribe v2 Realtime Turbo** and **Lite** variants (`scribe_v2_realtime_turbo` / `scribe_v2_realtime_lite`) in provider settings, wired through the proxy connect path
- ⚡ **ElevenLabs 实时模型** — 提供商设置中可选 **Scribe v2 Realtime Turbo** 与 **Lite**（`scribe_v2_realtime_turbo` / `scribe_v2_realtime_lite`），经代理连接生效
- 📁 **Gladia file transcription** — optional **Solaria-3** for async/file upload transcription; **live streaming stays on Solaria-1**
- 📁 **Gladia 文件转录** — 异步/文件上传转录可选 **Solaria-3**；**实时流式仍为 Solaria-1**

### Docs / 文档
- 📝 **README & docs sync** — provider tables and guides updated for AssemblyAI Universal-3.5 Pro, ElevenLabs Turbo/Lite, and Gladia Solaria-3 (file) vs Solaria-1 (live)
- 📝 **README 与文档同步** — 更新提供商表格与指南：AssemblyAI Universal-3.5 Pro、ElevenLabs Turbo/Lite、Gladia 文件 Solaria-3 与实时 Solaria-1

---

## [2.3.0-beta.1] - 2026-09-21

### 🧪 Beta preview / 测试预览版

This is a **beta preview** release (`2.3.0-beta.1`). Stable users on `latest.yml` / non-prerelease channels will **not** receive this update automatically.

此为 **测试预览版**（`2.3.0-beta.1`）。使用稳定版更新通道（`latest.yml` / 非预发布）的用户**不会**自动收到此更新。

### Added / 新增
- 🇰🇷 **Korean UI locale** — full Korean (`ko`) interface, language picker entry, and Electron tray / main-process strings
- 🇰🇷 **韩语界面** — 完整韩语（`ko`）UI、语言选择器入口，以及 Electron 托盘与主进程文案
- 🎙️ **FunASR / SenseVoice local ASR** — new local speech recognition provider (SenseVoice)
- 🎙️ **FunASR / SenseVoice 本地 ASR** — 新增本地语音识别提供商（SenseVoice）
- 🔊 **60DB provider** — integrated 60DB cloud ASR service with proxy route and config testers
- 🔊 **60DB 提供商** — 集成 60DB 云端 ASR 服务，含代理路由与配置检测
- ⬆️ **Soniox V5 models** — upgraded Soniox integration from V4 to V5
- ⬆️ **Soniox V5 模型** — Soniox 集成从 V4 升级至 V5
- 📁 **File transcription** — file upload transcription for `local_openai` and `sensevoice` providers
- 📁 **文件转录** — `local_openai` 与 `sensevoice` 提供商支持文件上传转录

### Fixed / 修复
- 🌐 **Provider i18n fallback** — provider names/descriptions no longer silently fall back to Chinese in non-zh locales
- 🌐 **提供商 i18n 回退** — 非中文环境下提供商名称/描述不再静默回退为中文
- 🌐 **Main process language at startup** — Electron main process now receives the user’s language choice on launch
- 🌐 **启动时主进程语言** — Electron 主进程在启动时即可获取用户所选语言
- 💬 **Localized user-facing errors** — `errors.*` / `throwUserError` paths localized; WhatsNew Korean copy and fallbacks improved
- 💬 **用户可见错误本地化** — `errors.*` / `throwUserError` 路径本地化；What's New 韩语文案与回退优化
- 🧩 **HypothesisBuffer single-blob** — split single-blob transcription results into words (fixes Issue #12 display/buffer behavior)
- 🧩 **HypothesisBuffer 单块结果** — 将单块转录结果拆分为词级数据（修复 Issue #12 显示/缓冲问题）
- 🍎 **macOS arm64 signing** — resolved “app is damaged” code signing issue on Apple Silicon builds
- 🍎 **macOS arm64 签名** — 修复 Apple Silicon 构建「应用已损坏」的代码签名问题
- 🔌 **Dynamic proxy port** — replaced hardcoded proxy port with dynamic port allocation
- 🔌 **动态代理端口** — 用动态端口分配替代硬编码代理端口
- 🔧 **60DB robustness** — improved 60DB provider error handling and zh-CN localization
- 🔧 **60DB 稳定性** — 改进 60DB 提供商错误处理与简体中文本地化
- 🔧 **Proxy / TypeScript** — fixed `proxyUrl.ts` type cast (TS2352) and async Promise issues; added missing sixtydb proxy route
- 🔧 **代理 / TypeScript** — 修复 `proxyUrl.ts` 类型转换（TS2352）与 async Promise 问题；补全 sixtydb 代理路由

### Changed / 变更
- 📦 **SenseVoice / 60DB config** — added missing config testers and barrel exports for new providers
- 📦 **SenseVoice / 60DB 配置** — 为新提供商补充配置检测与 barrel 导出

### Docs / 文档
- 📝 **Korean UI & prompt language** — documentation updated for Korean interface and prompt-language guidance
- 📝 **韩语 UI 与提示词语言** — 文档更新韩语界面与提示词语言说明

---

## [2.2.4] - 2026-05-21

### Added / 新增
- 🇻🇳 **Vietnamese translation target** — Vietnamese added to translation language dropdown and Soniox supported languages
- 🇻🇳 **越南语翻译目标** — 翻译语言下拉菜单和 Soniox 支持语言新增越南语
- 🌐 **File transcription i18n** — 27 new i18n keys replacing hardcoded Chinese strings in file upload/transcription UI
- 🌐 **文件转录国际化** — 27 个新 i18n key 替换文件上传/转录界面中的硬编码中文
- 🇯🇵 **Japanese README alignment** — Japanese README structure aligned with other language versions (community contribution)
- 🇯🇵 **日文 README 对齐** — 日文 README 结构与其他语言版本对齐（社区贡献）

### Fixed / 修复
- 🔧 **macOS tray icon sizing** — fixed tray icon appearing oversized on macOS by using 16×16 template image with proper resize
- 🔧 **macOS 托盘图标尺寸** — 修复 macOS 托盘图标过大的问题，使用 16×16 模板图像并正确缩放
- 🔧 **Tray icon loadTrayIcon() bug** — fixed macOS icon skipping `resizeForTray()` due to early return
- 🔧 **托盘图标 loadTrayIcon() 缺陷** — 修复 macOS 图标因提前返回而跳过 `resizeForTray()` 的问题
- 🔧 **Tray menu localization** — tray menu now dynamically rebuilds when language changes via IPC
- 🔧 **托盘菜单本地化** — 托盘菜单现在在语言通过 IPC 变更时动态重建
- 🔧 **Electron language persistence** — switched from unreliable LevelDB to `prefs.json` for saving language preference
- 🔧 **Electron 语言持久化** — 从不可靠的 LevelDB 切换到 `prefs.json` 保存语言偏好
- 🔧 **i18n function key safety** — added optional chaining (`?.()`) for function-valued i18n keys in file transcription components to prevent runtime errors
- 🔧 **i18n 函数键安全性** — 为文件转录组件中的函数类型 i18n key 添加可选链调用（`?.()`），防止运行时错误

### Docs / 文档
- 📝 Streamlined all READMEs by linking to documentation site instead of duplicating content
- 📝 精简所有 README，改为链接到文档站而非重复内容

---

## [2.2.3] - 2026-05-06

### Fixed / 修复
- 🔧 **Provider switch diarization content loss** — switching to a diarization-enabled provider (e.g. Soniox) no longer hides previously transcribed text; historical content now renders above speaker segments
- 🔧 **切换发言人识别模式内容丢失** — 切换到启用多发言人识别的提供商（如 Soniox）时，之前的转录内容不再消失，历史文本现在渲染在说话人分段之上
- 🔧 **IndexedDB retry on open failure** — if IndexedDB fails to open, subsequent calls now retry instead of permanently returning a rejected promise
- 🔧 **IndexedDB 打开失败后可重试** — IndexedDB 打开失败时后续调用现在会重试，而不是永久返回被拒绝的 Promise
- 🔧 **WebSocket close code RangeError** — proxy cores now sanitize upstream close codes to valid ranges before forwarding, preventing `RangeError` crashes
- 🔧 **WebSocket 关闭码 RangeError** — 代理核心现在在转发前将上游关闭码清理为合法范围，防止 `RangeError` 崩溃
- 🔧 **S3 backup listing pagination** — S3 backup list now fetches all objects using pagination instead of being capped at 100
- 🔧 **S3 备份列表分页** — S3 备份列表现在使用分页获取所有对象，不再硬编码 100 条上限
- 🔧 **Backup import overwrites provider API keys** — importing backup data now preserves existing provider API keys and credentials instead of overwriting them
- 🔧 **备份导入覆盖 API Key** — 导入备份数据时现在保留现有的提供商 API Key 和凭据，不再覆盖
- 🔧 **AI post-processing timeout** — non-streaming AI fetch calls (briefing, Q&A, mind map) now have a 120-second timeout to prevent indefinite hangs
- 🔧 **AI 后处理超时** — 非流式 AI 请求（摘要、问答、思维导图）现在有 120 秒超时，防止无限挂起
- 🔧 **Local runtime exit handler race condition** — fixed state race where the exit handler could read stale status by reordering spawn and state initialization
- 🔧 **本地运行时退出处理竞态** — 修复退出处理器读取陈旧状态的竞态条件，重新排列 spawn 和状态初始化顺序
- 🔧 **Frontend TypeScript compilation** — excluded Node-only proxy core files from frontend `tsconfig.json` to prevent browser-target compilation errors
- 🔧 **前端 TypeScript 编译** — 从前端 `tsconfig.json` 排除 Node-only 代理核心文件，防止浏览器目标编译错误

---

## [2.2.2] - 2026-05-04

### Added / 新增
- 🎨 **New color themes: Pink, Slate, Orange** — three new accent color themes for more personalization options
- 🎨 **新增主题配色：樱粉、石板灰、橙韵** — 三个全新主题色，提供更多个性化选择

### Changed / 变更
- 🎨 **Default theme changed to Violet** — new installations now use Violet as the default accent color instead of Cyan
- 🎨 **默认主题改为紫罗兰** — 新安装默认使用紫罗兰主题色代替青蓝

### Fixed / 修复
- 🔧 **Volc (火山引擎) desktop transcription timeout** — fixed 8-second idle timeout error when selecting desktop capture source by acquiring audio stream before connecting to the provider
- 🔧 **火山引擎桌面转录超时** — 修复选择桌面捕获源时因 8 秒无音频数据导致的超时断开，改为先获取音频源再连接服务
- 🔧 **Settings page fullscreen layout** — cloud providers no longer show an awkward two-column layout with isolated Language Hints section in fullscreen mode
- 🔧 **设置页面全屏布局** — 云服务商不再在全屏模式下显示不协调的两栏布局

---

## [2.2.1] - 2026-05-03

### Added / 新增
- 🤖 **AI side panel resizing** — drag the left edge of the AI side panel to resize its width; width is persisted across sessions
- 🤖 **AI 侧边栏拉伸** — 拖拽 AI 侧边栏左边缘可调整宽度，宽度跨会话持久保存
- 🎙️ **Real-time audio waveform** — live waveform visualization during recording
- 🎙️ **实时音频波形** — 录音时显示实时波形可视化
- 📤 **File upload UX** — added format hints and size estimation for file uploads
- 📤 **文件上传体验** — 文件上传新增格式提示和大小预估
- 💬 **AI streaming output** — AI chat conversations now display streaming responses in real-time
- 💬 **AI 流式输出** — AI 对话现在实时显示流式响应

### Changed / 变更
- 🎨 **Premium UI overhaul** — reduced visual noise with softer borders, restrained primary color usage, lighter font weights, and increased whitespace for a calmer, more elegant interface
- 🎨 **高级 UI 全面优化** — 边框淡化、主题色克制使用、字重减轻、留白增大，打造更沉稳优雅的界面
- 🗂️ **Tab bar redesign** — Notion/Dovetail style tab bar with neutral active state and bottom indicator
- 🗂️ **Tab 栏重设计** — Notion/Dovetail 风格，中性激活态配底部指示条
- 💬 **AI message bubbles** — user messages use foreground color, AI responses have transparent background
- 💬 **AI 消息气泡** — 用户消息使用前景色，AI 回复透明背景
- 📋 **Sidebar simplification** — active state uses left border indicator instead of primary color highlight
- 📋 **侧边栏精简** — 激活态使用左侧竖线替代主题色高亮
- 🎯 **Theme color picker** — redesigned from rectangular swatches to simple filled circles with checkmark selection
- 🎯 **主题色选择器** — 从矩形色块重新设计为简洁的纯色圆形加对勾选中
- 🗣️ **Speaker diarization** — upgraded to Dovetail-style colored badges
- 🗣️ **说话人分离** — 升级为 Dovetail 风格彩色标签
- 📑 **Review tabs** — restructured from 6 tabs to 4 (Transcript, Summary, Chat, MindMap) for cleaner navigation
- 📑 **回顾标签页** — 从 6 个标签精简为 4 个（转录、总结、对话、思维导图）

### Fixed / 修复
- 🔧 **AI side panel confirmation** — require user confirmation before opening AI side panel
- 🔧 **AI 侧边栏确认** — 打开 AI 侧边栏前需要用户确认
- 🔧 **AppearancePanel theme picker** — fixed duplicate theme picker not matching new circle design
- 🔧 **外观面板主题选择器** — 修复重复的主题选择器未匹配新圆形设计
- 🔧 **Cyan theme star icon** — removed unwanted star icon from cyan theme label
- 🔧 **青蓝主题星标** — 移除青蓝主题标签旁的多余星标图标

---

## [2.2.0] - 2026-05-03

### Added / 新增
- 📁 **File transcription** — upload audio/video files and transcribe offline with ten cloud ASR engines: Soniox, Volcengine, ElevenLabs, Mistral AI, Gladia, Deepgram, AssemblyAI, Cloudflare Workers AI, SiliconFlow, and Groq
- 📁 **文件转录** — 上传音频/视频文件，使用十种云端 ASR 引擎离线转录：Soniox、火山引擎、ElevenLabs、Mistral AI、Gladia、Deepgram、AssemblyAI、Cloudflare Workers AI、硅基流动和 Groq
- 🗣️ Speaker diarization and word-level timestamps for file transcription (provider-dependent)
- 🗣️ 文件转录支持说话人分离和词级时间戳（取决于引擎）
- 🌐 Multi-language detection and language hints for file transcription
- 🌐 文件转录支持多语言检测和语言提示

### Changed / 变更
- 📂 Sidebar navigation renamed from "文件转录" (File Transcription) to "文件" (File) for brevity
- 📂 侧栏导航从「文件转录」改为「文件」，更简洁
- 🎨 File transcription provider selector unified with settings page styling
- 🎨 文件转录提供商选择器与设置页面风格统一

### Fixed / 修复
- 🔧 **Volcengine file transcription** — correctly recognize appKey/accessKey in file transcription UI
- 🔧 **火山引擎文件转录** — 在文件转录 UI 中正确识别 appKey/accessKey
- 🔧 **Deepgram file transcription** — use `detect_language` instead of fixed language, fix speakerId mapping, fall back to whisper-large when Nova-3 returns empty results
- 🔧 **Deepgram 文件转录** — 使用 `detect_language` 代替固定语言，修复 speakerId 映射，Nova-3 返回空结果时回退到 whisper-large
- 🔧 **Gladia file transcription** — disable `code_switching` to prevent empty results, add empty result detection and diagnostics
- 🔧 **Gladia 文件转录** — 禁用 `code_switching` 防止返回空结果，新增空结果检测和诊断
- 🔧 **Cloudflare file transcription** — add file size limit check and improved error handling
- 🔧 **Cloudflare 文件转录** — 添加文件大小限制检查和改进的错误处理
- 🔧 **Language hints** — properly parse language hints from text input to array
- 🔧 **语言提示** — 正确解析文本输入的语言提示为数组

### Docs / 文档
- 📝 Updated all four READMEs (EN, ZH, TW, JA) with file transcription feature, complete 12-provider coverage, updated architecture diagrams
- 📝 更新全部四个 README（英文、简中、繁中、日文），新增文件转录功能、完善 12 个提供商覆盖、更新架构图
- 📝 Updated docs site (docs.delive.me) and landing page (delive.me) with file transcription feature cards and provider comparison updates
- 📝 更新文档站（docs.delive.me）和官网（delive.me），新增文件转录功能卡片和提供商对比表更新

---

## [2.1.1] - 2026-05-01

### Fixed / 修复
- 🔧 **Review tab scrolling** — fixed transcript and all other review tabs (AI Correction, Overview, AI Analysis, Chat, Mind Map) being unable to scroll when content exceeds visible area; root cause was a missing flex context on the tab content wrapper in `PreviewModal`
- 🔧 **回顾标签页滚动** — 修复转录文本及所有回顾标签页（AI 纠错、概览、AI 分析、对话、思维导图）内容超出可视区域时无法滚动的问题；根因是 `PreviewModal` 中标签页内容包裹层缺少 flex 上下文
- 🔧 **TypeScript build errors** — removed unused variable declarations in test files (`aiCorrection.test.ts`, `pcmWav.test.ts`) that caused CI build failures
- 🔧 **TypeScript 构建错误** — 移除测试文件中未使用的变量声明（`aiCorrection.test.ts`、`pcmWav.test.ts`），修复 CI 构建失败

---

## [2.1.0] - 2026-04-28

### Added / 新增
- ☁️ **Cloudflare Workers AI provider** — new ASR provider based on Whisper, with low cost and free tier
- ☁️ **Cloudflare Workers AI 提供商** — 基于 Whisper 的新 ASR 提供商，价格低廉且有免费额度
- 🤖 **AI post-processing smart text-source selection** — when AI correction is done, subsequent AI features (Summary, Chat, Mind Map, Analysis) automatically use corrected text; user-configurable preference (Auto / Always Original / Always Corrected) in AI settings panel
- 🤖 **AI 后处理智能文本源选择** — AI 纠错完成后，后续 AI 功能（摘要、对话、思维导图、分析）自动使用纠错文本；AI 设置面板中可配置偏好（自动 / 始终原始 / 始终纠错后）
- 🔔 **Text-source status banners** — AI Analysis, Chat, and Mind Map tabs now show a real-time banner indicating which text source is in use (original, corrected, or correction-in-progress)
- 🔔 **文本源状态横幅** — AI 分析、对话、思维导图标签页现在显示实时横幅，提示当前使用的文本源（原始、纠错后、或纠错进行中）
- 🧪 42 new tests for AI correction, hypothesis buffer, and PCM/WAV encoding (314 tests / 32 files)
- 🧪 新增 42 个测试覆盖 AI 校正、假设缓冲区和 PCM/WAV 编码（共 314 测试 / 32 文件）

### Changed / 变更
- 🔄 **Review tab reorder** — AI Correction tab moved next to Transcript for a more natural correction-first workflow (Transcript → AI Correction → Overview → AI Analysis → Chat → Mind Map)
- 🔄 **Review 标签页重排** — AI 纠错标签页移至转录文本旁边，形成更自然的纠错优先工作流（转录 → AI 纠错 → 概览 → AI 分析 → 对话 → 思维导图）
- 💾 **Correction streaming text persisted in store** — switching away from the AI Correction tab during an active correction no longer loses streaming progress; returning to the tab continues showing live output
- 💾 **纠错流式文本持久化到 store** — 纠错进行中切换到其他标签页不再丢失流式进度；返回后继续显示实时输出
- 🔀 **Provider list reordered** — cloud providers now sorted: Soniox → 火山引擎 → ElevenLabs → Mistral AI → Gladia → Deepgram → AssemblyAI → Cloudflare → 硅基流动 → Groq
- 🔀 **提供商列表重新排序** — 云端提供商新排序：Soniox → 火山引擎 → ElevenLabs → Mistral AI → Gladia → Deepgram → AssemblyAI → Cloudflare → 硅基流动 → Groq
- 🏗️ **Windowed batch transcription refactored** — LocalAgreement strategy with word-level timestamps for stable, deduplicated output (affects Cloudflare, Groq, SiliconFlow, LocalOpenAI)
- 🏗️ **Windowed batch 转录重构** — 使用 LocalAgreement 策略 + 词级时间戳实现稳定去重输出（影响 Cloudflare、Groq、硅基流动、本地 OpenAI）

### Fixed / 修复
- 🔧 **Cloudflare word timestamps** — correctly extract from `segments[].words[]` instead of non-existent top-level `result.words`
- 🔧 **Cloudflare 词级时间戳** — 从 `segments[].words[]` 正确提取，而非不存在的顶层 `result.words`
- 🔧 **Cloudflare anti-hallucination** — enabled native `vad_filter`, `condition_on_previous_text: false`, `hallucination_silence_threshold: 1`
- 🔧 **Cloudflare 反幻觉** — 启用原生 `vad_filter`、`condition_on_previous_text: false`、`hallucination_silence_threshold: 1`
- 🔧 **Silence detection** — now checks only last 3 seconds instead of entire 45s window, preventing stale audio from bypassing silence check
- 🔧 **静音检测** — 只检查最近 3 秒而非整个 45 秒窗口，防止旧音频残留导致检测失效
- 🔧 **Cloudflare translation flag** — removed incorrect `supportsTranslation` capability (Cloudflare translate is batch-only, English-only)
- 🔧 **Cloudflare 翻译标志** — 移除不正确的 `supportsTranslation` 能力（Cloudflare 翻译仅支持 batch 模式且只能翻译成英文）
- 🔧 Windowed batch transcript deduplication with fuzzy overlap matching
- 🔧 Windowed batch 转录去重，使用模糊重叠匹配

---

## [2.0.2-beta.3] - 2026-04-25

### Added / 新增
- 🤖 **AI Transcript Correction** — two modes: "Quick Fix" (direct streaming correction) and "Review & Fix" (detect issues first, user confirms, then correct)
- 🤖 **AI 转录纠错** — 双模式：「直接纠错」（流式输出纠正结果）和「先检测后纠错」（先检测问题，用户确认后再纠正）
- 🤖 Streaming output with real-time progress (character count, elapsed time, AI analysis status)
- 🤖 流式输出，实时进度显示（字符数、耗时、AI 分析状态）
- 🤖 Side-by-side diff comparison view after correction completes
- 🤖 纠错完成后的并排对比视图
- 📤 Export corrected transcript as TXT and Markdown
- 📤 支持导出纠错后的转录文本为 TXT 和 Markdown
- ⚙️ **AI Settings revamp** — custom model dropdown with search, per-feature model assignment (Briefing, Chat, Mind Map, Correction)
- ⚙️ **AI 设置重构** — 自定义模型下拉框带搜索，按功能分配模型（摘要、聊天、思维导图、纠错）

### Fixed / 修复
- 🔧 AI correction data now persists across app reloads (IndexedDB normalization fix)
- 🔧 AI 纠错数据现在在应用重启后持久保存（IndexedDB 序列化修复）
- 🔧 Correction status feedback improved — button shows loading state immediately, streaming area shows waiting message before first chunk
- 🔧 纠错状态反馈改进 — 按钮立即显示加载状态，流式区域在首个数据块到达前显示等待提示

---

## [2.0.2-beta.2] - 2026-04-25

### Added / 新增
- 📋 **What's New dialog** — auto-displays changelog after version update with bilingual (zh/en) support
- 📋 **更新日志弹窗** — 版本更新后自动展示更新内容，支持中英双语
- 📋 "View Changelog" button in Settings > About panel
- 📋 设置 > 关于 面板新增"查看更新日志"按钮

---

## [2.0.2-beta.1] - 2026-04-25

### Added / 新增
- ⚡ **Live config hot-switch** — toggle translation and speaker diarization during active recording without stopping (Soniox)
- ⚡ **录制中热切换** — 录制过程中无需停止即可切换翻译和发言人识别（Soniox）
- 🎛️ Quick Settings panel in recording controls for one-tap feature toggles
- 🎛️ 录制控件中的快捷设置面板，一键切换功能

### Fixed / 修复
- 🔧 **408 timeout on config switch** — fixed WebM header timing: pause recorder before WebSocket reconnect, restart after connect
- 🔧 **配置切换 408 超时** — 修复 WebM 头时序：在 WebSocket 重连前暂停录制，连接后重启
- 🔧 **Bluetooth device switch crash** — audio track `onended` no longer triggers `stopRecording` during device-change restart
- 🔧 **蓝牙设备切换崩溃** — 设备切换重启期间 audio track 的 `onended` 不再触发停止录制
- 🔧 **Device-change 408 timeout** — restartCapture now uses same WebM header timing pattern as config hot-switch
- 🔧 **设备切换 408 超时** — restartCapture 现在使用与配置热切换相同的 WebM 头时序

---

## [2.0.1] - 2026-04-21

### Fixed / 修复
- 🌐 **Comprehensive i18n overhaul** — replaced 150+ hardcoded Chinese strings across 21 files with proper i18n keys
- 🌐 **全面 i18n 修复** — 21 个文件中 150+ 处硬编码中文替换为 i18n key
- 🌐 Provider selector now displays translated names and descriptions when language is set to English (Volcengine → Volcengine, 硅基流动 → SiliconFlow, etc.)
- 🌐 Provider 选择器在英文模式下显示翻译后的名称和描述
- 🌐 All provider config fields (labels, descriptions, placeholders) are now fully translatable
- 🌐 所有 Provider 配置字段（标签、描述、占位符）现在完全可翻译
- 🌐 BundledRuntimeSetupGuide, LocalModelSetupGuide, CaptionOverlay, ServiceSettingsPanel — all UI strings now follow language setting
- 🌐 BundledRuntimeSetupGuide、LocalModelSetupGuide、CaptionOverlay、ServiceSettingsPanel 的所有 UI 文本现在跟随语言设置
- 🌐 Electron main process (tray menu, shortcuts, update dialogs) now respects saved language preference
- 🌐 Electron 主进程（托盘菜单、快捷键、更新对话框）现在遵循已保存的语言设置

### Added / 新增
- 🛠️ `electron/i18n.ts` — dedicated i18n module for Electron main process, reads saved language from renderer's localStorage
- 🛠️ `electron/i18n.ts` — Electron 主进程专用 i18n 模块，从渲染进程的 localStorage 读取语言设置
- 🛠️ `utils/providerI18n.ts` — translation helper for provider names, descriptions, and config fields
- 🛠️ `utils/providerI18n.ts` — Provider 名称、描述和配置字段的翻译工具函数
- 🌐 Added 213+ new i18n keys per locale covering bundledRuntime, localModel, captionOverlay, servicePanel, electron, and provider categories
- 🌐 每个语言包新增 213+ 翻译 key，覆盖 bundledRuntime、localModel、captionOverlay、servicePanel、electron 和 provider 分类

---

## [2.0.0] - 2026-04-18

### 🎨 Major UI/UX Overhaul / 重大界面重构

This release consolidates all beta changes (beta.1 through beta.10) into the stable 2.0.0 release.

此版本将所有测试版更改（beta.1 至 beta.10）整合为稳定的 2.0.0 正式版。

### Added / 新增
- 🧭 Persistent left sidebar navigation replacing the top header bar — 5 nav items (Live, Review, Topics, Caption, Settings), collapsible with Ctrl+B
- 🧭 固定左侧栏导航替代原有顶部导航栏 — 5 个导航项，支持 Ctrl+B 折叠
- ⌨️ Global Command Palette (Ctrl+K / Cmd+K) — search and execute commands
- ⌨️ 全局命令面板 (Ctrl+K / Cmd+K) — 搜索并执行命令
- 🔍 Search box in TitleBar — click to open Command Palette, coexists with REC indicator during recording
- 🔍 TitleBar 搜索框 — 点击打开命令面板，录制时与 REC 指示器共存
- 🤖 Dedicated AI Tab in Review page — extracted AI Briefing into its own tab
- 🤖 Review 页独立 AI Tab — 将 AI 摘要提取到独立标签页
- ⚙️ Settings restructured into 8 grouped panels — Provider, Appearance, Caption Style, AI Post-Processing, Open API, Cloud Backup, Data Management, About
- ⚙️ 设置页重构为 8 个分组面板
- 🎬 Caption style settings panel — full inline editing (font size, font family, text color, background, shadow, width, max lines, bilingual mode)
- 🎬 字幕样式设置面板 — 完整内嵌式字幕配置
- 🌐 **WebDAV cloud backup** — full implementation supporting Nutstore/Jianguoyun, Nextcloud, Alist, and any standard WebDAV server
- 🌐 **WebDAV 云端备份** — 完整实现，支持坚果云、Nextcloud、Alist 及任何标准 WebDAV 服务器
- 📦 Backup now includes Topics (schema v3)
- 📦 备份数据新增 Topics（schema v3）
- 🏠 Welcome card for new users on Live page
- 🏠 Live 页新用户欢迎卡片
- ✅ Post-recording guidance card with "View Details" and "Record Again" buttons
- ✅ 录制结束引导卡片
- 📊 Collapsible Activity Heatmap with persisted state
- 📊 可折叠活动热力图，状态持久化

### Changed / 变更
- 🔄 App.tsx — flex row layout with Sidebar + main content area
- 🔄 App.tsx — Sidebar + 主内容区的 flex 行布局
- 🎯 Recording button centered on Live page when idle
- 🎯 录制按钮在空闲时居中显示
- 🔧 Sidebar collapse toggle moved to top Logo row for better discoverability
- 🔧 侧栏折叠按钮移至顶部 Logo 行旁

### Fixed / 修复
- 🔑 Fix S3/WebDAV secret key not resolved from OS Safe Storage after app restart
- 🔑 修复 S3/WebDAV 密钥在应用重启后无法从系统安全存储中解密的问题
- 🔧 TitleBar search box uses Zustand store to open Command Palette (fixes Electron click issue)
- 🔧 TitleBar 搜索框改用 Zustand store 驱动 CommandPalette
- 🎯 Theme toggle alignment fixes in expanded sidebar
- 🎯 展开侧栏时主题切换按钮对齐修复
- 🌐 WebDAV auto-create basePath directory with MKCOL — fixes 404/409 errors on servers that require parent directories
- 🌐 WebDAV 上传前自动用 MKCOL 创建 basePath 目录

### Removed / 移除
- 🗑️ Removed CaptionControls from Live page — caption settings now only in Settings panel
- 🗑️ 移除 Live 页的字幕控制按钮

### Infrastructure / 基础设施
- 🔧 CI release workflow auto-detects pre-release tags and marks GitHub releases accordingly
- 🔧 CI 发布流程自动识别预发布 tag
- 🧪 256 tests passing across 29 test files
- 🧪 256 个测试通过，29 个测试文件

---

<details>
<summary>Beta changelog (beta.1 — beta.10)</summary>

## [2.0.0-beta.10] - 2026-04-17

### Fixed / 修复
- 🔑 Fix S3/WebDAV secret key not resolved from OS Safe Storage after app restart — `resolveApiKeysFromSafeStorage` now correctly decrypts cloud backup secrets (S3 secretAccessKey, WebDAV password)
- 🔑 修复 S3/WebDAV 密钥在应用重启后无法从系统安全存储中解密的问题 — 导致 S3 签名不匹配错误
- 🔑 Also added cloud backup secrets to migration path (`migrateApiKeysToSafeStorage`)
- 🔑 同时将云备份密钥纳入迁移路径

---

## [2.0.0-beta.9] - 2026-04-17

### Added / 新增
- 🌐 **WebDAV cloud backup** — full implementation (test, upload, list, download, delete) supporting Nutstore/Jianguoyun, Nextcloud, Alist, and any standard WebDAV server
- 🌐 **WebDAV 云端备份** — 完整实现（测试/上传/列表/下载/删除），支持坚果云、Nextcloud、Alist 及任何标准 WebDAV 服务器
- 📦 Backup now includes Topics (schema v3) — all themes/categories are backed up alongside sessions, tags, and settings
- 📦 备份数据新增 Topics（schema v3） — 主题/分类现在与会话、标签、设置一起备份

### Changed / 变更
- Backup schema upgraded from v2 to v3 with backward compatibility for v2 imports
- 备份 schema 从 v2 升级到 v3，兼容 v2 格式导入

---

## [2.0.0-beta.8] - 2026-04-17

### Changed / 变更
- 🎯 Recording button centered on Live page when idle — column layout with centered alignment, switches to horizontal during recording
- 🎯 录制按钮在空闲时居中显示 — 垂直居中布局，录制时切换为水平布局

### Removed / 移除
- 🗑️ Removed CaptionControls from Live page — caption settings are now only accessible via Settings panel
- 🗑️ 移除 Live 页的字幕控制按钮 — 字幕设置仅通过设置页面访问

---

## [2.0.0-beta.7] - 2026-04-17

### Added / 新增
- 🎬 Caption style settings panel in Settings — full inline editing (font size, font family, text color, background, shadow, width, max lines, bilingual mode)
- 🎬 字幕样式设置面板 — Settings 中新增完整内嵌式字幕配置（字号、字族、文字颜色、背景色、阴影、宽度、行数、双语模式）
- 🎤 CaptionControls restored to Live page — quick toggle + style popup below recording controls
- 🎤 Live 页恢复字幕快捷控制 — 录制控制区下方的字幕开关 + 样式弹窗

### Changed / 变更
- 📋 Settings navigation expanded from 7 to 8 groups (added Caption Style after Appearance)
- 📋 设置导航从 7 组扩展为 8 组（外观后新增字幕样式）

---

## [2.0.0-beta.6] - 2026-04-17

### Fixed / 修复
- 🔧 Search box in TitleBar now uses Zustand store to open Command Palette (fixes click not responding in Electron)
- 🔧 TitleBar 搜索框改用 Zustand store 驱动 CommandPalette（修复 Electron 中点击无响应）

---

## [2.0.0-beta.5] - 2026-04-17

### Added / 新增
- 🔍 Search box in TitleBar — click to open Command Palette (Ctrl+K), shows shortcut hint, coexists with REC indicator during recording
- 🔍 TitleBar 搜索框 — 点击打开命令面板 (Ctrl+K)，显示快捷键提示，录制时与 REC 指示器共存

### Changed / 变更
- 📐 Live page content vertically centered when idle — recording mode keeps top-aligned flow for transcript growth
- 📐 Live 页空闲时内容垂直居中 — 录制模式保持顶部对齐以适应转录内容增长

---

## [2.0.0-beta.4] - 2026-04-17

### Fixed / 修复
- 🎯 Align theme toggle icon center with navigation icons in expanded sidebar
- 🎯 展开侧栏时主题切换图标中心与导航图标精确对齐

---

## [2.0.0-beta.3] - 2026-04-17

### Fixed / 修复
- 🎨 Theme toggle button left-aligned in expanded sidebar (was incorrectly centered)
- 🎨 展开侧栏时主题切换按钮改为左对齐（之前错误地居中）

---

## [2.0.0-beta.2] - 2026-04-17

### Changed / 变更
- 🔧 Sidebar collapse toggle moved from bottom to top Logo row for better discoverability
- 🔧 侧栏折叠按钮从底部移至顶部 Logo 行旁，更易发现
- 🎨 Bottom area now only contains theme toggle, cleaner layout
- 🎨 底部区域仅保留主题切换，布局更简洁

---

## [2.0.0-beta.1] - 2026-04-17

### 🎨 Major UI/UX Overhaul / 重大界面重构

This is a beta release for the complete frontend redesign. Existing users on stable releases will **not** receive this update automatically.

此版本为前端全面重构的测试版。稳定版用户**不会**自动收到此更新。

### Added / 新增
- 🧭 Persistent left sidebar navigation replacing the top header bar — 5 nav items (Live, Review, Topics, Caption, Settings), collapsible with Ctrl+B, width persisted to localStorage
- 🧭 固定左侧栏导航替代原有顶部导航栏 — 5 个导航项，支持 Ctrl+B 折叠，宽度持久化到 localStorage
- ⌨️ Global Command Palette (Ctrl+K / Cmd+K) — search and execute commands including navigation, caption toggle, and data export
- ⌨️ 全局命令面板 (Ctrl+K / Cmd+K) — 搜索并执行命令，包括导航、字幕切换、数据导出
- 🤖 Dedicated AI Tab in Review page — extracted AI Briefing (summary, keywords, action items, chapters) from OverviewTab into its own tab
- 🤖 Review 页独立 AI Tab — 将 AI 摘要/关键词/待办/章节从 OverviewTab 提取到独立标签页
- ⚙️ Settings restructured into 7 grouped panels — Provider, Appearance, AI Post-Processing, Open API, Cloud Backup, Data Management, About
- ⚙️ 设置页重构为 7 个分组面板 — 服务商、外观、AI 后处理、开放 API、云备份、数据管理、关于
- 🏠 Welcome card for new users on Live page — friendly guidance instead of auto-redirect to Settings
- 🏠 Live 页新用户欢迎卡片 — 友好引导替代自动跳转到设置
- ✅ Post-recording guidance card — "Session saved" with "View Details" and "Record Again" buttons after stopping recording
- ✅ 录制结束引导卡片 — 停止录制后显示"会话已保存"并提供"查看详情"和"再次录制"按钮
- 📊 Collapsible Activity Heatmap — click header to expand/collapse, state persisted to localStorage
- 📊 可折叠活动热力图 — 点击标题展开/折叠，状态持久化
- 🎯 5 new Settings panel components: AppearancePanel, AiPostProcessPanel, OpenApiPanel, DataManagementPanel, AboutPanel
- 🎯 5 个新设置面板组件
- 🪝 2 new hooks: `useSidebarState` (sidebar collapse + Ctrl+B), `useCaptionToggle` (caption on/off via IPC)
- 🪝 2 个新 Hook：`useSidebarState`（侧栏折叠 + Ctrl+B）、`useCaptionToggle`（IPC 字幕开关）

### Changed / 变更
- 🔄 App.tsx — removed top header bar, switched to flex row layout with Sidebar + main content area
- 🔄 App.tsx — 移除顶部导航栏，改为 Sidebar + 主内容区的 flex 行布局
- 🎨 TitleBar — added recording state indicator (● REC + duration) in the drag area, clickable to jump to Live
- 🎨 TitleBar — 拖拽区新增录制状态指示器（● REC + 时长），点击跳转 Live
- 🌐 ActivityHeatmap — migrated 13 hardcoded copy strings to i18n system (`t.heatmap.*`)
- 🌐 ActivityHeatmap — 13 个硬编码文案迁移到 i18n 系统
- 🌐 CaptionControls — migrated 17 hardcoded Chinese preset names (colors, backgrounds, fonts) to i18n keys
- 🌐 CaptionControls — 17 个硬编码中文预设名迁移到 i18n 键
- 🌐 HistoryPanel — removed `language === 'zh'` hardcoded copy pattern, now uses `t.history.railDescription`
- 🌐 HistoryPanel — 移除 `language === 'zh'` 硬编码模式，改用 i18n
- ♿ HistoryPanel session rows — added `role="button"`, `tabIndex={0}`, keyboard activation (Enter/Space)
- ♿ HistoryPanel 会话行 — 新增 `role="button"`、`tabIndex={0}`、键盘激活
- ♿ TopicsView topic cards — fixed nested `<button>` issue, outer element changed to `<div role="button">`
- ♿ TopicsView 主题卡片 — 修复嵌套 `<button>` 问题

### Infrastructure / 基础设施
- 🔧 CI release workflow now auto-detects pre-release tags (`-beta`, `-alpha`, `-rc`) and marks GitHub releases accordingly — stable users will not see pre-release updates
- 🔧 CI 发布流程现在自动识别预发布 tag 并标记为 GitHub pre-release — 稳定版用户不会收到预发布更新
- 🧪 256 tests passing across 29 test files (up from 210)
- 🧪 256 个测试通过，29 个测试文件（从 210 个增长）

</details>

---

## [1.7.1] - 2026-04-17

### Added / 新增
- ☁️ S3-compatible cloud backup — upload, download, list, and delete session backups to any S3-compatible storage (AWS S3, MinIO, Cloudflare R2, etc.)
- ☁️ S3 兼容云端备份 — 支持将会话备份上传、下载、列出和删除到任意 S3 兼容存储（AWS S3、MinIO、Cloudflare R2 等）
- 🔧 Cloud Backup settings panel under General tab with full S3 configuration (endpoint, region, bucket, prefix, accessKeyId, secretAccessKey, forcePathStyle)
- 🔧 通用设置下新增云备份面板，提供完整 S3 配置（endpoint、region、bucket、prefix、accessKeyId、secretAccessKey、forcePathStyle）
- 🔗 One-click connection test, manual backup, and backup history with restore/delete actions
- 🔗 一键测试连接、手动备份，以及备份历史列表（支持恢复/删除操作）
- 🔄 Auto-backup on recording complete toggle — optionally push a backup after every session ends
- 🔄 录制完成自动备份开关 — 可选在每次会话结束后自动推送备份
- 🔐 S3 secretAccessKey encrypted via Electron `safeStorage` before persisting to settings
- 🔐 S3 secretAccessKey 在持久化到设置前通过 Electron `safeStorage` 加密
- 🧪 Added `cloudBackup.test.ts` with 8 tests covering IPC config builder and type guards (total: 210 tests / 24 files)
- 🧪 新增 `cloudBackup.test.ts`，包含 8 个测试覆盖 IPC 配置构建与类型守卫（总计：210 测试 / 24 文件）

### Changed / 变更
- 📦 Added `@aws-sdk/client-s3` dependency for S3 operations in the Electron main process
- 📦 新增 `@aws-sdk/client-s3` 依赖，用于 Electron 主进程中的 S3 操作
- 🏗️ Extended `ElectronAPI` interface with 5 new IPC channels: `cloudBackupTest`, `cloudBackupUpload`, `cloudBackupList`, `cloudBackupDownload`, `cloudBackupDelete`
- 🏗️ 扩展 `ElectronAPI` 接口，新增 5 个 IPC 通道：`cloudBackupTest`、`cloudBackupUpload`、`cloudBackupList`、`cloudBackupDownload`、`cloudBackupDelete`
- 🌐 Added 45 new i18n keys for cloud backup UI in both English and Chinese locales
- 🌐 为云备份 UI 新增 45 个中英文国际化键

---

## [1.7.0] - 2026-04-17

### Added / 新增
- 🌐 Open API ecosystem — local REST API with 8 endpoints (`/api/v1/sessions`, `/status`, `/topics`, `/tags`, etc.) allowing external programs to access DeLive data
- 🌐 开放 API 生态 — 本地 REST API 提供 8 个端点，允许外部程序访问 DeLive 数据
- 📡 WebSocket live transcript stream at `/ws/live` for real-time caption broadcasting to external clients
- 📡 WebSocket 实时转录流（`/ws/live`），向外部客户端广播实时字幕
- 🤖 Standalone MCP server (`mcp/delive-mcp-server.js`) exposing 6 tools and 2 resources for AI agents (Claude Desktop, Cursor, etc.)
- 🤖 独立 MCP 服务器（`mcp/delive-mcp-server.js`）封装 6 个 Tools 和 2 个 Resources，供 AI Agent 使用
- 🛡️ Open API toggle in Settings with optional Bearer token authentication — API is disabled by default, token supports both REST headers and WebSocket query params
- 🛡️ 设置页新增 Open API 开关与可选 Bearer Token 鉴权 — API 默认关闭，Token 同时支持 REST 请求头和 WebSocket 查询参数
- 📋 Agent Skill definition (`skills/delive-transcript-analyzer/SKILL.md`) providing structured guidance for AI agents
- 📋 Agent Skill 定义文件，为 AI Agent 提供使用 DeLive 的结构化指引
### Changed / 变更
- 🔌 Default server port changed from 3001 to 23456 to reduce conflicts with common development tools
- 🔌 默认服务端口从 3001 改为 23456，减少与常用开发工具的端口冲突
- 🏗️ Refactored `apiIpc.ts` to internalize `getMainWindow` reference, simplifying the API server's dependency structure
- 🏗️ 重构 `apiIpc.ts`，内置 `getMainWindow` 引用，简化 API 服务器依赖结构
- 📝 Updated README.md and README_ZH.md with Open API documentation, new project structure entries, and security table additions
- 📝 更新中英文 README，新增 Open API 文档、项目结构条目和安全表条目

### Removed / 移除
- 🗑️ Removed `demo/` directory — REST API and WebSocket usage examples are already covered in the Agent Skill (`SKILL.md`) and README
- 🗑️ 移除 `demo/` 目录 — REST API 和 WebSocket 的使用示例已在 Agent Skill (`SKILL.md`) 和 README 中完整覆盖

---

## [1.6.1] - 2026-03-12

### Fixed / 修复
- 🐛 Fixed topic assignment being silently discarded during session persistence — `normalizeTranscriptSession()` was missing the `topicId` field, causing it to be stripped every time a session was cached or saved
- 🐛 修复主题归属在 session 持久化过程中被静默丢弃的问题 — `normalizeTranscriptSession()` 遗漏了 `topicId` 字段，导致每次缓存或保存时该字段被清除

---

## [1.6.0] - 2026-03-12

### Added / 新增
- 📂 Topics feature — organize sessions into project-like topic containers (similar to ChatGPT Projects) with full CRUD, card-grid view, and per-topic detail pages
- 📂 主题功能 — 将录制会话按主题/项目归类（类似 ChatGPT 项目），支持完整 CRUD、卡片网格视图和主题详情页
- 🏷️ Topic picker in Live view — select a topic before recording so sessions are automatically assigned; badge displays current topic with one-click clear
- 🏷️ 录制页主题选择器 — 录制前选择主题，session 自动归类；徽章显示当前主题，一键清除
- 🔀 "Move to Topic" / "Remove from Topic" in Review → Overview tab — reassign existing sessions to topics or move them back to uncategorized
- 🔀 Review → Overview tab 新增"移入主题"/"移出主题"操作，可将已有 session 重新归类或移回未分类
- 🔍 Global search includes topic sessions — searching in Review still finds sessions inside topics
- 🔍 全局搜索包含主题内 session — 在 Review 中搜索仍能找到主题内的 session

### Changed / 变更
- 🧭 Navigation bar now includes a Topics tab between Review and Settings
- 🧭 导航栏在 Review 和 Settings 之间新增 Topics 标签页
- 📋 Review view now hides sessions that belong to a topic (they live inside their topic's detail view); search mode still shows all
- 📋 Review 视图默认隐藏已归入主题的 session（它们在主题详情页中查看）；搜索模式下仍显示全部

---

## [1.5.1] - 2026-03-11

### Added / 新增
- 🧠 AI Chat now renders Markdown responses with full GFM support: headings, lists, tables, bold/italic, and syntax-highlighted code blocks with one-click copy
- 🧠 AI 对话现已支持 Markdown 渲染：标题、列表、表格、粗体/斜体，以及带语法高亮和一键复制的代码块
- 👤 Added user and AI avatars to chat messages for clearer visual distinction
- 👤 对话消息新增用户和 AI 头像，视觉区分更清晰
- 📋 Added hover action bar on chat messages: Copy and Regenerate for AI replies, Copy for user messages
- 📋 对话消息新增悬停操作栏：AI 回复支持复制和重新生成，用户消息支持复制
- ⬇️ Added floating "Scroll to bottom" button in chat when scrolled up
- ⬇️ 对话向上滚动时显示浮动"滚动到底部"按钮
- 🗑️ Added delete button for conversation threads in AI Chat
- 🗑️ AI 对话新增删除对话线程按钮
- 🎬 Added animated sliding indicator on Review tab bar with keyboard arrow navigation
- 🎬 Review 标签栏新增滑动动画指示器，支持键盘左右箭头切换
- ♿ Added ARIA tablist/tab/tabpanel roles and keyboard navigation to Review tabs
- ♿ 为 Review 标签页添加 ARIA tablist/tab/tabpanel 角色和键盘导航

### Changed / 变更
- 💬 Redesigned AI Chat input: auto-resizing textarea (1–6 rows), Enter to send, compact status-aware send button
- 💬 重新设计 AI 对话输入框：自动伸缩文本区域（1–6 行）、Enter 发送、紧凑的状态感知发送按钮
- ⏳ Replaced spinner loading state with animated thinking dots indicator
- ⏳ 将旋转加载指示器替换为跳动圆点思考动画
- 📝 Polished TranscriptTab: timestamps in left gutter, color-coded speaker badges, consecutive same-speaker merging, hover highlight, improved translation separator
- 📝 优化转录文本标签页：左侧时间戳、彩色说话人标签、连续同一说话人合并、悬停高亮、翻译分隔线改进
- 🎨 Chat messages now use max-w-3xl centered layout for better readability
- 🎨 对话消息改为 max-w-3xl 居中布局，提升可读性

### Fixed / 修复
- 🐛 Fixed Session Library title truncation caused by invisible action buttons reserving layout space
- 🐛 修复 Session Library 标题被不可见操作按钮占位导致的截断问题
- 🐛 Fixed mind map text barely visible in dark mode by forcing foreground color on SVG text elements
- 🐛 修复暗色模式下思维导图文字几乎不可见的问题，强制 SVG 文字使用前景色
- 🐛 Fixed "New Conversation" button in AI Chat having no effect due to useEffect immediately resetting the active thread
- 🐛 修复 AI 对话"新建对话"按钮无效的问题，原因是 useEffect 立即重置了活动线程
- 🐛 Fixed Today/Yesterday date groups in Session Library not responding to fold/unfold toggle
- 🐛 修复 Session Library 中"今天"/"昨天"日期分组无法折叠/展开的问题
- 🐛 Adjusted Live page transcript container: wider (max-w-5xl) and shorter height to eliminate unnecessary scrolling
- 🐛 调整 Live 页转录容器：加宽至 max-w-5xl，缩短高度以消除多余滚动

---

## [1.5.0] - 2026-03-11

### Added / 新增
- 🎨 Built a shared UI component library: Button, Badge, Switch, EmptyState, StatusIndicator, and DialogShell for consistent styling across the app
- 🎨 构建共享 UI 组件库：Button、Badge、Switch、EmptyState、StatusIndicator 和 DialogShell，统一全局样式
- 🎯 Added `warning`, `success`, `info` semantic color tokens across all five themes (light & dark)
- 🎯 为全部五套主题（亮/暗模式）新增 `warning`、`success`、`info` 语义色彩 token
- 🖥️ Introduced workspace view switching (live / review / settings) via Zustand, replacing modal-based navigation
- 🖥️ 基于 Zustand 引入工作区视图切换（live / review / settings），替代原有弹窗式导航
- ♿ Added `aria-label` to 20+ icon-only buttons and fixed hover-only action visibility for keyboard/touch users
- ♿ 为 20+ 图标按钮添加 `aria-label`，修复仅 hover 可见的操作按钮对键盘/触屏用户的可访问性

### Changed / 变更
- 🏗️ Overhauled homepage: removed verbose descriptions, promoted TranscriptDisplay as primary stage, compacted header with Badge status indicators
- 🏗️ 重构首页：删除冗长说明文案，将 TranscriptDisplay 升级为主舞台，头部压缩为 Badge 状态指示
- 🔄 Refactored PreviewModal and ApiKeyConfig into dual-mode components (modal / full-page view), enabling dedicated Review Desk and Settings workspace views
- 🔄 将 PreviewModal 与 ApiKeyConfig 重构为双模式组件（弹窗/全页视图），支持独立的 Review Desk 与 Settings 工作区
- 🎛️ Restyled RecordingControls from a large centered button to a compact horizontal control bar
- 🎛️ 将录制控件从大尺寸居中按钮重构为紧凑水平控制条
- 🎨 Replaced hardcoded Tailwind color classes with semantic design tokens across 16 component files
- 🎨 在 16 个组件文件中将硬编码 Tailwind 颜色类替换为语义设计 token
- 📝 Unified minimum font size to 12px (`text-xs`), eliminating `text-[10px]`/`text-[11px]` anti-patterns
- 📝 统一最小字号为 12px（`text-xs`），消除 `text-[10px]`/`text-[11px]` 反模式
- ⚡ Shortened animation durations (reveal-up 500→250ms, fade 400→200ms) and compressed stagger delays
- ⚡ 缩短动画时长（reveal-up 500→250ms，fade 400→200ms）并压缩交错延迟
- 🔍 HistoryPanel: instant debounced search, simplified export actions, always-visible action buttons
- 🔍 历史面板：即时防抖搜索、精简导出操作、操作按钮始终可见
- 🌊 Marked Cyan as recommended brand theme with star indicator in settings
- 🌊 在设置中将 Cyan 标记为推荐品牌主题色并添加星标

### Fixed / 修复
- 🐛 Fixed content clipping in Settings and Review Desk views caused by incorrect flex layout and missing TitleBar spacing
- 🐛 修复 Settings 和 Review Desk 视图因 flex 布局错误与 TitleBar 间距缺失导致的内容遮挡
- 🐛 Fixed whisper.cpp repeating the last phrase during audio silence/pause by adding PCM16 RMS silence detection that skips enqueueing silent chunks
- 🐛 修复 whisper.cpp 在音频静音/暂停时循环重复最后一句的问题，通过 PCM16 RMS 静音检测跳过静音帧入队
- 🔧 Added comprehensive `prefers-reduced-motion` coverage for all animations
- 🔧 为所有动画添加完整的 `prefers-reduced-motion` 覆盖

---

## [1.4.4] - 2026-03-10

### Added / 新增
- 💬 Added session-level AI Q&A with persistent ask history, transcript-grounded answers, citation snippets, and support for multiple conversation threads inside a single saved session
- 💬 新增会话级 AI 问答，支持持久化问答历史、基于 transcript 的回答、引用片段，以及单个会话内的多对话线程
- 🧠 Added AI-generated session mind maps using Markmap-compatible Markdown with local editing, live preview, and session persistence
- 🧠 新增 AI 思维导图功能，基于 Markmap-compatible Markdown 生成，支持本地编辑、实时预览与会话持久化
- 🖼️ Added mind map export actions for SVG and PNG directly from session preview
- 🖼️ 新增会话详情中的思维导图 SVG / PNG 导出能力
- 🧪 Added session schema coverage for Q&A and mind map payloads, increasing frontend coverage from 180 to 184 tests
- 🧪 新增会话 schema 对问答与思维导图数据的测试覆盖，前端测试总数从 180 提升到 184

### Changed / 变更
- ✨ Upgraded the session AI panel into a more conversation-like chat experience inspired by modern AI chat products, with suggestions, fixed composer area, and threaded context switching
- ✨ 将会话 AI 面板升级为更接近现代 AI 产品的对话体验，支持建议问题、固定输入区和多线程上下文切换
- 🗺️ Reworked mind map export sizing and cropping based on actual rendered SVG bounds to avoid partial exports and excessive whitespace
- 🗺️ 基于实际渲染后的 SVG 边界重写思维导图导出尺寸与裁切逻辑，避免只导出部分内容或出现大面积留白

---

## [1.4.3] - 2026-03-10

### Added / 新增
- 🤖 Added AI post-process settings for OpenAI-compatible briefing generation, including configurable base URL, model, optional API key, and output language
- 🤖 新增 AI 后处理设置，支持配置 OpenAI-compatible briefing 生成的 Base URL、模型、可选 API Key 与输出语言
- ✨ Added session-level AI briefing flow with structured `summary`, `actionItems`, `keywords`, and `chapters` persisted into `postProcess`
- ✨ 新增会话级 AI briefing 工作流，结构化生成 `summary`、`actionItems`、`keywords` 与 `chapters`，并写回 `postProcess`
- 🧪 Added AI post-process parser coverage and post-process lifecycle tests, increasing frontend coverage from 176 to 180 tests
- 🧪 新增 AI 后处理解析测试与 post-process 生命周期测试，前端测试总数从 176 提升到 180

### Changed / 变更
- 🪟 Updated the history preview modal to surface AI briefing cards and allow one-click generate / regenerate actions alongside transcript review
- 🪟 更新历史预览弹窗，新增 AI briefing 卡片，并支持在查看 transcript 时一键生成 / 重新生成
- 🔐 Extended safeStorage and backup settings handling to cover AI post-process credentials and configuration
- 🔐 扩展 safeStorage 与备份设置处理链路，覆盖 AI 后处理凭据与配置

---

## [1.4.2] - 2026-03-08

### Added / 新增
- 🌐 Added Soniox bilingual caption flow across transcript, preview, overlay, and session persistence
- 🌐 新增 Soniox 双语字幕流，贯通主转录区、预览弹窗、悬浮字幕与会话持久化
- 🗣️ Added Soniox speaker diarization UI with speaker-grouped transcript and preview segments
- 🗣️ 新增 Soniox 多发言人识别界面，支持按说话人分组展示实时转录与预览分段
- 🧪 Added `windowedBatch` provider batching utility and unit tests for replay-style ASR backends
- 🧪 新增 `windowedBatch` provider 批处理工具与单元测试，用于回放式 ASR 后端

### Changed / 变更
- 🧱 Completed P0 provider and storage foundations by extracting shared Volc proxy core plus modular settings / session / secret storage helpers
- 🧱 完成 P0 provider 与存储基础设施收尾：抽离共享火山代理核心，并拆分 settings / session / secret storage 辅助模块
- 🔄 Extended the Soniox realtime pipeline to carry translation and speaker metadata through provider session, caption bridge, and stored transcript sessions
- 🔄 扩展 Soniox 实时链路，使翻译与说话人元数据贯通 provider session、caption bridge 与转录会话存储

### Fixed / 修复
- 🎛️ Scoped bilingual caption mode to Soniox so unsupported providers no longer expose the toggle or mixed behavior
- 🎛️ 将双语字幕模式限制为 Soniox，避免不支持的 provider 暴露开关或出现混合行为

---

## [1.4.1] - 2026-03-08

### Added / 新增
- 🧪 Added rolling-audio and caption-wrap tests, increasing frontend coverage from 129 to 146 tests
- 🧪 新增滚动音频缓冲与字幕换行测试，前端测试总数从 129 提升到 146

### Changed / 变更
- ✅ Added frontend quality gates: runnable ESLint v9 config, root `check` script, and GitHub Actions lint/test/build validation before packaging
- ✅ 增加前端质量闸门：补齐可运行的 ESLint v9 配置、根级 `check` 脚本，以及 GitHub Actions 在打包前执行 lint/test/build 校验
- ♻️ Replaced unbounded session replay buffers for Groq / SiliconFlow / Local OpenAI-compatible / whisper.cpp with rolling transcription windows
- ♻️ 将 Groq / SiliconFlow / Local OpenAI-compatible / whisper.cpp 的无限累积重转写缓冲改为滚动转写窗口
- 🗂️ Extended transcript session schema for future translation, speaker, segment, source-meta, and post-process data
- 🗂️ 扩展转录会话 schema，为后续翻译、说话人、分段、来源元数据与后处理结果预留字段
- 🧩 Split `ApiKeyConfig`, `BundledRuntimeSetupGuide`, and `electron/localRuntime.ts` into smaller focused modules to improve maintainability
- 🧩 拆分 `ApiKeyConfig`、`BundledRuntimeSetupGuide` 与 `electron/localRuntime.ts`，降低单文件复杂度并提升可维护性

### Fixed / 修复
- 🖥️ Reworked caption rendering to use a stable-text plus active-text model so partial updates only affect the live tail instead of reflowing the whole visible block
- 🖥️ 重构字幕渲染为“稳定文本 + 活动文本”模型，partial 更新只影响最后的活动尾部，不再反复重排整个可见字幕块
- 📏 Updated caption line wrapping to use measured visual width instead of a fixed character-count estimate
- 📏 字幕换行改为基于真实测量宽度，而不是固定字符数估算

---

## [1.4.0] - 2026-03-08

### Added / 新增
- 🏗️ Split monolithic `transcriptStore` into `uiStore`, `settingsStore`, `sessionStore`, `tagStore` with backward-compatible facade
- 🏗️ 将单体 `transcriptStore` 拆分为 `uiStore`、`settingsStore`、`sessionStore`、`tagStore`，保留向后兼容外观层
- 🔬 Split monolithic `useASR` hook into `CaptureManager`, `CaptionBridge`, `ProviderSessionManager` services; deleted obsolete `useSoniox`
- 🔬 将单体 `useASR` hook 拆分为 `CaptureManager`、`CaptionBridge`、`ProviderSessionManager` 服务；删除废弃的 `useSoniox`
- 🧪 Added Vitest framework with 129 unit tests covering `providerConfig`, `subtitleExport`, `transcriptStabilizer`, `storage`, and `BaseASRProvider`
- 🧪 引入 Vitest 测试框架，编写 129 个单元测试覆盖核心纯函数和类逻辑
- ⚡ Migrated audio processing from deprecated `ScriptProcessorNode` to `AudioWorklet` with automatic fallback
- ⚡ 将音频处理从已废弃的 `ScriptProcessorNode` 迁移至 `AudioWorklet`，支持自动回退
- 🩺 One-click diagnostics export — collects system info, redacted config, and last 500 log entries into a JSON file
- 🩺 一键导出诊断包 — 收集系统信息、脱敏配置和最近 500 条日志到 JSON 文件

### Security / 安全
- 🔒 IPC sender verification — all sensitive IPC handlers now validate the caller is a trusted window
- 🔒 IPC 发送者验证 — 所有敏感 IPC handler 现在验证调用者为可信窗口
- 🛡️ Content Security Policy (CSP) injected into main window with safe `connect-src` for local models
- 🛡️ 主窗口注入内容安全策略 (CSP)，为本地模型配置安全的 `connect-src`
- 🚫 Navigation guard blocks unexpected URL loads; path allowlist for `path-exists` IPC
- 🚫 导航守卫阻止意外 URL 加载；`path-exists` IPC 增加路径白名单
- 🔐 API keys encrypted via Electron `safeStorage` (Windows DPAPI / macOS Keychain) with transparent migration
- 🔐 API 密钥通过 Electron `safeStorage`（Windows DPAPI / macOS Keychain）加密存储，支持透明迁移

### Changed / 变更
- 🗄️ Unified persistence: settings and tags now dual-write to localStorage (fast sync) + IndexedDB (durable backup), with auto-restore on localStorage loss
- 🗄️ 统一持久化：settings 和 tags 现在双写 localStorage（快速同步）+ IndexedDB（持久备份），localStorage 丢失时自动恢复
- 📦 IndexedDB schema upgraded from v1 to v2 with automatic migration
- 📦 IndexedDB schema 从 v1 升级到 v2，支持自动迁移

---

## [1.3.5] - 2026-03-07

### Changed / 变更
- Refactored `electron/main.ts` into focused modules for proxy, updater, caption window, tray, shortcuts, desktop source, app IPC, and local runtime orchestration
- 将 `electron/main.ts` 进一步拆分为更聚焦的模块：代理、更新、字幕窗口、托盘、快捷键、桌面源、通用 IPC 与本地 runtime 编排
- `electron/main.ts` was reduced from a giant multi-domain file to a much thinner application-composition entry
- `electron/main.ts` 从一个超大多职责文件收缩为更薄的应用组装入口

### Fixed / 修复
- Improved Volcengine error reporting so DNS / network failures surface as actionable messages instead of raw `ENOTFOUND`
- 优化火山引擎错误提示，DNS / 网络失败现在会显示可操作的信息，而不是原始 `ENOTFOUND`

---

## [1.3.4] - 2026-03-07

### Added / 新增
- 💾 Recording autosave and interrupted-session recovery prompt
- 💾 新增长录制自动保存与中断会话恢复提示

### Changed / 变更
- 🗄️ Transcript session persistence now uses IndexedDB as the primary store with legacy localStorage migration
- 🗄️ 转录会话持久化改为以 IndexedDB 为主存，并自动迁移旧 localStorage 数据
- 🧭 Provider transport metadata now distinguishes realtime, session-replay, and local-runtime paths in shared ASR logic and provider selection UI
- 🧭 Provider 传输元数据现在在共享 ASR 逻辑与服务商选择界面中区分实时、整段重转写与本地运行时路径

### Fixed / 修复
- ♻️ Capture restart now follows explicit provider restart policy instead of guessing from audio input mode
- ♻️ 采集重启流程现在遵循明确的 provider restart 策略，不再根据音频输入模式误判
- 🎙️ Local OpenAI-compatible sessions no longer reconnect unnecessarily during capture restart
- 🎙️ 修复本地 OpenAI-compatible 会话在采集重启时不必要重连的问题

---

## [1.3.3] - 2026-03-07

### Fixed / 修复
- 🖥️ Caption window no longer closes unexpectedly when clicking caption text, lock button, main-window close, or minimize
- 🖥️ 修复字幕文字、锁按钮、主窗口关闭与最小化时字幕意外消失的问题
- 🖱️ Prevented click-through from the caption overlay into the main-window caption toggle
- 🖱️ 阻止字幕窗口点击穿透到主界面的字幕开关按钮
- 📌 Reinforced caption overlay topmost behavior during main window hide, minimize, restore, and show transitions
- 📌 增强主窗口隐藏、最小化、恢复、显示过程中的字幕置顶稳定性
- 🎙️ SiliconFlow Qwen Omni models now route to the correct multimodal endpoint instead of the ASR-only endpoint
- 🎙️ 修复硅基流动 Qwen Omni 模型错误调用 ASR 接口的问题，改为走正确的多模态接口
- 📝 Groq and SiliconFlow transcript updates now stabilize incremental text instead of rewriting the whole sentence on each poll
- 📝 修复 Groq 与 SiliconFlow 轮询转写整段回滚的问题，改为稳定增量文本输出

### Changed / 变更
- 🏷️ SiliconFlow model labels now distinguish `[ASR]` and `[Multimodal]` routes in settings
- 🏷️ 硅基流动模型在设置中新增 `[ASR]` 与 `[多模态]` 路由标识
- 🧭 Groq and SiliconFlow are no longer marked as true streaming providers in the UI
- 🧭 Groq 与硅基流动在界面中不再标记为真正流式提供商

---

## [1.3.2] - 2026-03-06

### Added / 新增
- 🔌 Groq cloud ASR provider - Whisper large-v3-turbo / large-v3 via Groq API
- 🔌 Groq 云端 ASR 服务商 - 通过 Groq API 使用 Whisper large-v3-turbo / large-v3
- 🔌 SiliconFlow cloud ASR provider - SenseVoice, TeleSpeech, Qwen Omni models
- 🔌 硅基流动云端 ASR 服务商 - 支持 SenseVoice、TeleSpeech、Qwen Omni 模型
- 📜 Node.js-based release notes generator reading from CHANGELOG.md
- 📜 基于 Node.js 的发布说明生成器，从 CHANGELOG.md 读取内容

### Fixed / 修复
- 🖥️ Caption window white-flash on Windows eliminated via ready-to-show pattern
- 🖥️ 通过 ready-to-show 模式消除 Windows 上字幕窗口的白色闪烁
- 🖥️ Caption text now properly cleared between recording sessions
- 🖥️ 录制会话之间字幕文本现在正确清除
- 🖥️ Caption window follows main window display on multi-monitor setups
- 🖥️ 多显示器环境下字幕窗口跟随主窗口所在显示器
- 🖥️ Caption state (text, style, draggable) synced on window recreation
- 🖥️ 字幕窗口重建时同步状态（文本、样式、拖拽）
- 🎨 Caption style settings now properly merge with defaults for new fields
- 🎨 字幕样式设置现在正确合并默认值以支持新字段

### Changed / 变更
- 📄 License changed from MIT to Apache-2.0
- 📄 许可证从 MIT 更改为 Apache-2.0
- 📝 All README translations refreshed for v1.3.2
- 📝 所有 README 翻译已为 v1.3.2 更新
- 📝 Local-runtimes documentation clarified (build-time vs runtime assets)
- 📝 本地运行时文档已澄清（构建时资产与运行时资产）

---

## [1.3.0] - 2026-03-02

### Added / 新增
- 🍎 macOS support - Native traffic light integration, ScreenCaptureKit audio capture, DMG distribution
- 🍎 macOS 支持 - 原生红绿灯集成、ScreenCaptureKit 音频捕获、DMG 分发
- 🐧 Linux support - AppImage/DEB packages, PulseAudio loopback, auto-update for AppImage
- 🐧 Linux 支持 - AppImage/DEB 包、PulseAudio 回环捕获、AppImage 自动更新
- 🖥️ Cross-platform caption window - Transparent overlay on Win/Mac, composited fallback on Linux
- 🖥️ 跨平台字幕窗口 - Win/Mac 透明叠加层、Linux 合成器回退
- 🎨 Multi-color theme system - Cyan/Violet/Rose/Green/Amber theme palette
- 🎨 多色主题系统 - 青色/紫色/玫瑰/绿色/琥珀色主题

### Fixed / 修复
- 🔧 `setIgnoreMouseEvents` forward option guard for Linux compatibility
- 🔧 `setIgnoreMouseEvents` forward 选项 Linux 兼容性守卫
- 📦 Platform-specific extraResources to avoid packaging unnecessary icons
- 📦 平台专属 extraResources 避免打包不必要的图标
- 🖼️ ICNS generation skip on non-macOS platforms
- 🖼️ 非 macOS 平台跳过 ICNS 生成
- 🔤 Linux CJK font fallback in caption.html
- 🔤 caption.html 中 Linux CJK 字体回退
- ⌨️ globalShortcut.register() try-catch for Linux environments
- ⌨️ globalShortcut.register() 为 Linux 环境添加 try-catch
- 💬 dialog.showMessageBox TypeScript type fix when mainWindow is destroyed
- 💬 dialog.showMessageBox 主窗口销毁时的 TypeScript 类型修复

---

## [1.0.2] - 2026-01-20

### Added / 新增
- 🎬 SRT/VTT subtitle export - Export transcriptions as subtitle files
- 🎬 SRT/VTT 字幕导出 - 将转录内容导出为字幕文件
- ⏱️ Token timestamp support - Save timing information for subtitle generation
- ⏱️ Token 时间戳支持 - 保存时间信息用于字幕生成

---

## [1.0.1] - 2026-01-20

### Added / 新增
- 🔄 Auto-update feature - Check and download updates from GitHub Releases
- 🔄 自动更新功能 - 从 GitHub Releases 检查和下载更新
- ⚙️ "Auto-check updates on startup" setting toggle
- ⚙️ "启动时自动检查更新"设置开关
- 📄 Traditional Chinese README (README_TW.md)
- 📄 繁体中文 README (README_TW.md)
- 🤖 GitHub Actions workflow for automated releases
- 🤖 GitHub Actions 自动发布工作流

### Fixed / 修复
- 🔇 Silent handling of 404 errors when no release exists
- 🔇 当没有发布版本时静默处理 404 错误

---

## [1.0.0] - 2026-01-19

### Added / 新增
- 🎯 Real-time audio transcription with system audio capture
- 🎯 实时音频转录，支持系统音频捕获
- 🔌 Multi-ASR provider support (Soniox, Volcengine)
- 🔌 多 ASR 服务商支持（Soniox、火山引擎）
- 🌍 Multi-language support (60+ languages)
- 🌍 多语言支持（60+ 种语言）
- 📚 History records with tags and search
- 📚 历史记录管理，支持标签和搜索
- 📤 Export to TXT files
- 📤 导出为 TXT 文件
- 🎨 Dark/Light theme support
- 🎨 深色/浅色主题支持
- 🖥️ Modern frameless window UI
- 🖥️ 现代化无边框窗口界面
- 🚀 Auto-start at login option
- 🚀 开机自启动选项
- 💾 Data import/export for backup
- 💾 数据导入/导出备份功能
- 🌐 Chinese and English interface
- 🌐 中英文界面支持

---

## How to use this file / 如何使用此文件

When releasing a new version:
发布新版本时：

1. Add a new section at the top with the version number and date
   在顶部添加新的版本号和日期

2. List changes under appropriate categories:
   在适当的分类下列出更改：
   - **Added** / 新增 - New features
   - **Changed** / 变更 - Changes in existing functionality
   - **Deprecated** / 废弃 - Soon-to-be removed features
   - **Removed** / 移除 - Removed features
   - **Fixed** / 修复 - Bug fixes
   - **Security** / 安全 - Security improvements

3. Update the version in `package.json`
   更新 `package.json` 中的版本号

4. Create and push a git tag
   创建并推送 git tag
   ```bash
   git tag v1.0.2
   git push origin v1.0.2
   ```
