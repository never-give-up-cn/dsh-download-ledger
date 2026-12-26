# Download ledger

Records download, install and extract commands executed in every DSH conversation and the locations of the resulting files. A **下载记录 / Downloads** entry appears in the left sidebar after installation.

## Features

- Detects `curl`, `wget`, PowerShell `Invoke-WebRequest` / `iwr` / `Invoke-RestMethod` / `irm`, `aria2c`, `axel`, BITS, and `git clone` file downloads.
- Detects installations (`pip install`, `npm` / `pnpm` / `yarn`, `winget`, `choco`, `scoop`, `apt`, `msiexec`, etc.) and archive extraction (`Expand-Archive`, `tar -x`, `7z x`, `unzip`), with inferred target directories where available.
- Resolves destination paths against the command's working directory and simple shell/PowerShell variables, and checks whether each file still exists on disk along with its file size.
- Two views: records grouped by conversation (filterable by download / install / extract), and a deduplicated file-location list filterable by existing / missing / unconfirmed.
- Full-text search across commands, URLs, paths, and conversation titles; copy command or path; open the source conversation.
- Live capture of new commands plus a one-time backfill of existing DSH session logs.

## Storage

History is stored locally as JSONL under `~/.dsh/download-ledger/sessions/`. No downloaded file content is copied or modified; only commands, URLs, and paths are indexed.
