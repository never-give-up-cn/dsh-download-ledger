# 下载记录 / Download ledger

DeepSeek Harness（DSH）插件：在左侧栏提供「下载记录」入口，汇总所有会话中执行的下载、安装、解压命令，以及文件保存位置与当前存在状态，方便查找与管理。

## 功能

- **操作识别**
  - 下载：`curl`、`wget`、`Invoke-WebRequest` / `iwr`、`Invoke-RestMethod` / `irm`、`aria2c`、`axel`、BITS、`git clone`
  - 安装：`pip` / `uv install`、`npm` / `pnpm` / `yarn install|add`、`winget` / `choco` / `scoop` / `apt` / `brew` / `dotnet tool` / `cargo` / `go install`、`msiexec /i`、带安装语义的 `Start-Process`
  - 解压：`Expand-Archive`、`tar -x`、`7z x`、`unzip`
- **路径解析**：提取下载链接与目标路径，相对路径按命令工作目录解析，支持常见 `$var` / `$env:VAR` / `Join-Path` 变量展开；动态表达式保留原文并标注「路径包含未解析的变量」。
- **文件管理**：检查目标文件/目录是否仍存在及文件大小，区分「文件存在 / 目录存在 / 文件已不存在 / 路径待确认」。
- **两种视图**：「按对话」查看命令详情并支持按「下载 / 安装 / 解压」筛选；「文件位置」提供去重后的路径清单，按存在状态筛选。支持全文搜索、一键复制路径/命令、跳回来源对话。
- **实时 + 历史**：实时监听会话工具调用，首次启用自动补录已有 DSH 会话日志（含 `.zstd`）。

## 安装

在 DSH 的 **插件 → 添加插件 → 本地目录** 中选择本目录；安装后左侧栏会出现「下载记录 / Downloads」入口。

要求 DSH `^0.3.0-rc.4`。

## 数据与接口

- 本地记录：`%USERPROFILE%\.dsh\download-ledger\sessions\*.jsonl`，补录水位 `scanned.json`
- 同源 HTTP 接口（需请求头 `x-download-ledger-request: 1`）：
  - `/download-ledger/api/state` — 统计与对话分组
  - `/download-ledger/api/session?sessionId=...&sinceSeq=...` — 单会话记录（增量）
  - `/download-ledger/api/files?limit=...` — 去重文件位置清单
  - `/download-ledger/api/search?q=...&limit=...` — 命令/路径/链接/对话搜索

## 开发

```powershell
node --test test/extract.test.mjs
```

`lib/extract.js` 是纯函数识别器；`index.js` 负责采集、持久化、历史补录与 HTTP API；`client.js` 注册 `sidebar.panellist` 与 `main` 槽并使用宿主主题变量渲染面板。

## 已知限制

- 动态计算的路径（例如带随机 GUID 的 `$tmp`）无法静态展开，界面会标注「路径待确认」并保留原始表达式。
- `winget` / `apt` 等系统级包管理器安装到系统环境，没有单一可追踪的落地文件路径，仅记录命令与说明。

---

# Download ledger (English)

A DeepSeek Harness plugin that records download, install and extract commands across conversations, resolves destination paths, and shows whether the resulting files still exist. Open **下载记录 / Downloads** from the left sidebar. Built for DSH `^0.3.0-rc.4`; run `node --test test/extract.test.mjs` to test the detector.
