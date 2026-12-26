# Download ledger

A DeepSeek Harness plugin that records download, install and extract commands across all conversations and shows where the resulting files are saved. Open **下载记录 / Downloads** from the left sidebar.

## What it records

- Shell commands from `pwsh`, `bash`, and `terminal_send` tool calls that perform file downloads with `curl`, `wget`, `Invoke-WebRequest` / `iwr`, `Invoke-RestMethod` / `irm`, `aria2c`, `axel`, `bitsadmin` / `Start-BitsTransfer`, or `git clone`.
- Install commands (`pip install`, `npm` / `pnpm` / `yarn`, `winget`, `choco`, `scoop`, `apt`, `msiexec`, etc.) and archive extraction (`Expand-Archive`, `tar -x`, `7z x`, `unzip`).
- Download URLs, destination file paths (resolved relative to the command's working directory and simple shell/PowerShell variables), working directory, session title, and timestamp.
- Whether each recorded file currently exists on disk, plus its size.

## How to use

1. Click the download icon in the left sidebar.
2. Filter by operation type (download / install / extract), browse records grouped by conversation, or switch to **File locations** for a flat list of unique paths with existence status and size.
3. Search by command, file name, path, URL, or conversation title; filter files by still-exists / missing; copy paths with one click; jump back to the source conversation.

Records are stored as JSONL under `~/.dsh/download-ledger/sessions/`, with existing DSH session logs indexed on first activation.
