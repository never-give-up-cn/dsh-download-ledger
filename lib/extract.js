import os from 'node:os';
import path from 'node:path';

const URL_RE = /(?:https?|ftp):\/\/[^\s<>"'`)\]}]+/gi;
const SINKS = new Set(['nul', '/dev/null', '-', '$null', 'con', 'con:', 'none']);

const TOOL_NAMES = [
  ['Invoke-WebRequest', 'powershell'],
  ['Invoke-RestMethod', 'powershell'],
  ['Start-BitsTransfer', 'bits'],
  ['curl.exe', 'curl'],
  ['wget.exe', 'wget'],
  ['aria2c.exe', 'aria2'],
  ['axel.exe', 'axel'],
  ['bitsadmin.exe', 'bits'],
  ['curl', 'curl'],
  ['wget', 'wget'],
  ['aria2c', 'aria2'],
  ['axel', 'axel'],
  ['bitsadmin', 'bits'],
  ['iwr', 'powershell'],
  ['irm', 'powershell'],
];

/** Split a shell/PowerShell script into command segments without breaking quoted strings. */
function segments(command) {
  const parts = [];
  let current = '';
  let quote = null;
  let escaped = false;
  const flush = () => {
    const trimmed = current.trim();
    if (trimmed) parts.push(trimmed);
    current = '';
  };
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && quote !== "'") {
      current += ch;
      escaped = true;
      continue;
    }
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '\n' || ch === ';' || ch === '|' || ch === '&') {
      // `&&`, `||`, `2>&1`, `>&`, background `&` all behave as separators here.
      flush();
      continue;
    }
    current += ch;
  }
  flush();
  return parts;
}

/** Strip command prefixes and PowerShell syntactic wrappers to expose the command word. */
function commandHead(segment) {
  let text = segment.trim();
  for (let i = 0; i < 12; i += 1) {
    const before = text;
    text = text.replace(/^[&.'`]+/, '');
    text = text.replace(/^(?:sudo|env|time|nohup|call|start|cmd\s+\/c|powershell(?:\.exe)?(?:\s+-[A-Za-z]+)*|pwsh(?:\.exe)?(?:\s+-[A-Za-z]+)*)\s+/i, '');
    text = text.replace(/^(?:try\s*\{|catch\s*(?:\([^)]*\))?\s*\{|finally\s*\{|if\s*\([^)]*\)\s*\{|else\s*\{|foreach\s*\([^)]*\)\s*\{|for\s*\([^)]*\)\s*\{|while\s*\([^)]*\)\s*\{|do\s*\{|function\s+[A-Za-z_][\w-]*\s*(?:\([^)]*\))?\s*\{|\{\s*)/i, '');
    text = text.replace(/^\}\s*(?:else\s*\{|catch\s*(?:\([^)]*\))?\s*\{|finally\s*\{)?/i, '');
    text = text.trim();
    if (text === before) break;
  }
  return text;
}

function detectTool(head) {
  if (/^git\s+clone(?:\s|$)/i.test(head)) return { kind: 'git-clone', label: 'git clone', rest: head.replace(/^git\s+clone\s*/i, '') };
  const quoted7z = head.match(/^(?:"[^"]*7z[ar]?\.exe"|'[^']*7z[ar]?\.exe')\s+x\b/i);
  if (quoted7z) {
    return { kind: '7z-extract', category: 'extract', label: '7z x', rest: head.slice(quoted7z[0].length).trim() };
  }
  for (const [name, kind] of TOOL_NAMES) {
    const re = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$|["'])`, 'i');
    if (re.test(head)) {
      return { kind, label: name.toLowerCase(), rest: head.slice(name.length).trim() };
    }
  }
  const operations = [
    [/^Expand-Archive\b/i, 'expand-archive', 'extract'],
    [/^tar(?:\.exe)?\s+-(?:[A-Za-z]*x|--extract)/i, 'tar-extract', 'extract'],
    [/^(?:7z|7za|7zr)(?:\.exe)?\s+x(?=\s|$)/i, '7z-extract', 'extract'],
    [/^unzip(?:\.exe)?\b/i, 'unzip', 'extract'],
    [/^(?:uv\s+pip\s+install|uv\s+tool\s+install|pip(?:\d)?\s+install)\b/i, 'pip-install', 'install'],
    [/^(?:npm\s+(?:install|i|add)|pnpm\s+(?:add|install)|yarn\s+(?:add|install))\b/i, 'npm-install', 'install'],
    [/^(?:winget|choco|scoop|apt-get|apt|brew|dotnet\s+tool|cargo|go)\s+install\b/i, 'pkg-install', 'install'],
    [/^Install-Module\b/i, 'pkg-install', 'install'],
    [/^msiexec(?:\.exe)?\s+\/i\b/i, 'installer', 'install'],
  ];
  for (const [re, kind, category] of operations) {
    const match = head.match(re);
    if (match) return { kind, category, label: match[0].trim().toLowerCase(), rest: head.slice(match[0].length).trim() };
  }
  const startProcess = head.match(/^Start-Process\b/i);
  const startRest = startProcess ? head.slice(startProcess[0].length) : '';
  if (startProcess && /(?:setup|installer|\.msi\b|\.msix\b|\s\/S(?:\s|$))/i.test(startRest)
    && /\.(?:exe|msi|msix)(?:\s|["']|$)/i.test(startRest)) {
    return { kind: 'installer', category: 'install', label: 'start-process', rest: head.slice(startProcess[0].length).trim() };
  }
  return null;
}

const INSTALL_KINDS = new Set(['pip-install', 'npm-install', 'pkg-install', 'installer']);
const EXTRACT_KINDS = new Set(['expand-archive', 'tar-extract', '7z-extract', 'unzip']);
export function categoryOf(descriptor) {
  if (descriptor?.category) return descriptor.category;
  if (INSTALL_KINDS.has(descriptor?.kind)) return 'install';
  if (EXTRACT_KINDS.has(descriptor?.kind)) return 'extract';
  return 'download';
}

function positionalTokens(rest) {
  const tokens = rest.match(/(?:"[^"]+"|'[^']+'|\S+)/g) || [];
  return tokens.filter((token) => !/^-/.test(token)).map((token) => stripQuotes(token));
}

function attached7zOutput(rest) {
  const quoted = rest.match(/(?:^|\s)"-o([^"]+)"/);
  if (quoted) return stripQuotes(quoted[1]);
  const match = rest.match(/(?:^|\s)-o(?:"([^"]+)"|'([^']+)'|(\S+))/);
  return match ? stripQuotes(match[1] ?? match[2] ?? match[3]) : null;
}

/** Collect literal and simple derived shell variable assignments from the full command. */
function variableMap(command) {
  const vars = new Map();
  const pwsh = /\$([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/gm;
  for (const match of command.matchAll(pwsh)) {
    const key = match[1].toLowerCase();
    const value = match[2].trim().replace(/;.*$/, '').trim();
    if (/^(["']).*\1$/.test(value)) vars.set(key, stripQuotes(value));
    else if (/^["'][^"']+["']\s*\+\s*["'][^"']+["']$/.test(value)) {
      vars.set(key, value.split('+').map((part) => stripQuotes(part)).join(''));
    } else {
      const join = value.match(/^Join-Path\s+(?:"([^"]+)"|'([^']+)'|\$([A-Za-z_][\w]*))\s+(?:"([^"]+)"|'([^']+)'|\$([A-Za-z_][\w]*))/i);
      if (join) {
        const left = join[1] ?? join[2] ?? vars.get((join[3] || '').toLowerCase());
        const right = join[4] ?? join[5] ?? vars.get((join[6] || '').toLowerCase());
        if (left && right) vars.set(key, path.join(left, right));
      }
    }
  }
  const bash = /(?:^|[\n;&|])\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(["'])(.*?)\2/g;
  for (const match of command.matchAll(bash)) vars.set(match[1], match[3]);
  // Interpolate variables defined earlier in the command (e.g. "$base\file.zip").
  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const [key, value] of vars) {
      if (typeof value !== 'string' || !value.includes('$')) continue;
      const expanded = expandPath(value, vars, process.env, process.cwd());
      if (!expanded.unresolved && expanded.text !== value) {
        vars.set(key, expanded.text);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return vars;
}

function stripQuotes(value) {
  let text = String(value ?? '').trim();
  while (text.length >= 2) {
    if ((text[0] === '"' && text.at(-1) === '"') || (text[0] === "'" && text.at(-1) === "'")) {
      text = text.slice(1, -1).trim();
    } else {
      break;
    }
  }
  return text;
}

/** Expand simple PowerShell/bash variables; report whether anything remained unresolved. */
function expandPath(raw, variables, env, cwd) {
  let text = stripQuotes(raw);
  let unresolved = false;
  text = text.replace(/\$env:([A-Za-z_][A-Za-z0-9_]*)/gi, (full, key) => {
    const value = env?.[key];
    if (typeof value === 'string' && value) return value;
    unresolved = true;
    return full;
  });
  text = text.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (full, a, b) => {
    const name = a || b;
    if (name.toLowerCase() === 'home') return os.homedir();
    if (name.toLowerCase() === 'pwd') return cwd;
    if (variables.has(name)) return variables.get(name);
    if (variables.has(name.toLowerCase())) return variables.get(name.toLowerCase());
    unresolved = true;
    return full;
  });
  if (text === '~' || text.startsWith('~/') || text.startsWith('~\\')) {
    text = path.join(os.homedir(), text.slice(1));
  }
  return { text, unresolved };
}

function cleanUrls(text) {
  const urls = [];
  for (const match of String(text || '').matchAll(URL_RE)) {
    const url = match[0].replace(/[.,;:!?]+$/, '');
    if (!urls.includes(url)) urls.push(url);
  }
  return urls;
}

/** Short single-letter flags are case sensitive (`-o` vs `-O`); long flags are not. */
function flagRegex(name, suffix) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flags = name.length <= 2 ? '' : 'i';
  return new RegExp(`(?:^|\\s)${escaped}${suffix}`, flags);
}

/** Extract the value of a flag, tolerating quoted values and `-Flag:value`. */
function flagValue(rest, names) {
  for (const name of names) {
    const attached = flagRegex(name, ':(?:"([^"]+)"|\'([^\']+)\'|(\\S+))');
    const match = rest.match(attached);
    if (match) return stripQuotes(match[1] ?? match[2] ?? match[3]);
    const separate = flagRegex(name, '(?=\\s|$)\\s+(?:"([^"]+)"|\'([^\']+)\'|(\\S+))');
    const match2 = rest.match(separate);
    if (match2) return stripQuotes(match2[1] ?? match2[2] ?? match2[3]);
  }
  return null;
}

function hasFlag(rest, names) {
  for (const name of names) {
    if (flagRegex(name, '(?=\\s|$)').test(rest)) return true;
  }
  return false;
}

function urlFilename(url) {
  try {
    const parsed = new URL(url);
    const base = decodeURIComponent(path.posix.basename(parsed.pathname));
    return base && base !== '/' ? base : null;
  } catch {
    return null;
  }
}

function makePath(raw, variables, env, cwd, note) {
  const trimmed = stripQuotes(raw);
  if (!trimmed || SINKS.has(trimmed.toLowerCase()) || /\(|\bJoin-Path\b/i.test(trimmed)) return null;
  const expanded = expandPath(trimmed, variables, env, cwd);
  if (!expanded.text || SINKS.has(expanded.text.toLowerCase())) return null;
  const resolved = expanded.unresolved ? null : path.resolve(cwd, expanded.text);
  return {
    raw: trimmed,
    path: resolved || expanded.text,
    resolved: Boolean(resolved),
    note: expanded.unresolved ? '路径包含未解析的变量' : (note || null),
  };
}

/** Extract output paths and URLs for one download command segment. */
function targetsFor(tool, rest, urls, variables, env, cwd) {
  const files = [];
  const notes = [];
  const push = (raw, note) => {
    const item = makePath(raw, variables, env, cwd, note);
    if (item && !files.some((existing) => existing.path === item.path && existing.raw === item.raw)) files.push(item);
  };
  const primaryUrl = urls[0] || null;

  if (tool.kind === 'curl') {
    const output = flagValue(rest, ['-o', '--output']);
    if (output) push(output);
    const dir = flagValue(rest, ['--output-dir', '--output-directory']);
    if (dir) {
      const name = hasFlag(rest, ['-O', '--remote-name']) || hasFlag(rest, ['-J', '--remote-header-name'])
        ? urlFilename(primaryUrl)
        : null;
      if (name) push(`${dir.replace(/[\\/]+$/, '')}\\${name}`);
    }
    if (hasFlag(rest, ['-O', '--remote-name']) && primaryUrl) {
      const name = urlFilename(primaryUrl);
      if (name) push(name, '由下载链接推断');
    }
    if (!output && !dir) {
      const redirect = rest.match(/(?:^|\s)>>?\s*(?:"([^"]+)"|'([^']+)'|(\S+))/);
      if (redirect) push(redirect[1] ?? redirect[2] ?? redirect[3]);
    }
  } else if (tool.kind === 'wget') {
    const output = flagValue(rest, ['-O', '--output-document']);
    if (output) push(output);
    const dir = flagValue(rest, ['-P', '--directory-prefix']);
    const name = output ? null : urlFilename(primaryUrl);
    if (dir && name) push(`${dir.replace(/[\\/]+$/, '')}\\${name}`, '由下载链接推断');
    else if (!output && name) push(name, '由下载链接推断');
  } else if (tool.kind === 'powershell') {
    const output = flagValue(rest, ['-OutFile', '-Outf', '-o']);
    if (output) push(output);
  } else if (tool.kind === 'aria2') {
    const output = flagValue(rest, ['-o', '--out']);
    const dir = flagValue(rest, ['-d', '--dir']);
    if (output && dir && !/[\\/]/.test(output)) {
      push(`${dir.replace(/[\\/]+$/, '')}\\${output}`);
    } else if (output) {
      push(output);
    } else if (dir) {
      const name = urlFilename(primaryUrl);
      if (name) push(`${dir.replace(/[\\/]+$/, '')}\\${name}`, '由下载链接推断');
    }
    if (!output && !dir && primaryUrl) {
      const name = urlFilename(primaryUrl);
      if (name) push(name, '由下载链接推断');
    }
  } else if (tool.kind === 'axel') {
    const output = flagValue(rest, ['-o', '--output']);
    if (output) push(output);
    else if (primaryUrl) {
      const name = urlFilename(primaryUrl);
      if (name) push(name, '由下载链接推断');
    }
  } else if (tool.kind === 'bits') {
    const dest = flagValue(rest, ['-Destination', '-dest']) || rest.trim().split(/\s+/).at(-1);
    if (dest && !/^\/download$/i.test(dest)) push(dest);
  } else if (tool.kind === 'git-clone') {
    const positional = positionalTokens(rest);
    const target = positional.find((item, index) => index > 0 && !cleanUrls(item).length) || positional[1];
    const source = positional.find((item) => cleanUrls(item).length || /^git@/i.test(item));
    if (target) push(target);
    else if (source) {
      const name = source.replace(/\.git$/, '').split('/').filter(Boolean).pop();
      if (name) push(name, '由仓库地址推断');
    }
  } else if (tool.kind === 'expand-archive') {
    const dest = flagValue(rest, ['-DestinationPath', '-Destination', '-d']);
    const archive = flagValue(rest, ['-Path', '-LiteralPath']);
    if (dest) push(dest, '解压目标目录');
    if (archive) notes.push(`压缩包: ${archive}`);
  } else if (tool.kind === 'tar-extract') {
    const dest = flagValue(rest, ['-C', '--directory']);
    const archive = positionalTokens(rest).find((token) => !/^[A-Za-z]*[xvf]/i.test(token));
    if (dest) push(dest, '解压目标目录');
    else push('.', '解压到当前工作目录');
    if (archive) notes.push(`压缩包: ${archive}`);
  } else if (tool.kind === '7z-extract') {
    const dest = attached7zOutput(rest) || flagValue(rest, ['-o']);
    const archive = positionalTokens(rest)[0];
    if (dest) push(dest, '解压目标目录');
    else push('.', '解压到当前工作目录');
    if (archive) notes.push(`压缩包: ${archive}`);
  } else if (tool.kind === 'unzip') {
    const dest = flagValue(rest, ['-d']);
    const archive = positionalTokens(rest)[0];
    if (dest) push(dest, '解压目标目录');
    else push('.', '解压到当前工作目录');
    if (archive) notes.push(`压缩包: ${archive}`);
  } else if (tool.kind === 'pip-install') {
    const target = flagValue(rest, ['-t', '--target']);
    if (target) push(target, 'Python 包安装目录');
    else notes.push('安装到当前 Python 环境');
  } else if (tool.kind === 'npm-install') {
    const prefix = flagValue(rest, ['--prefix']);
    if (hasFlag(rest, ['-g', '--global'])) notes.push('全局安装到 Node 环境');
    else {
      const dir = prefix ? path.resolve(cwd, prefix) : path.resolve(cwd, 'node_modules');
      push(dir, prefix ? '由 --prefix 推断' : '由工作目录推断');
    }
  } else if (tool.kind === 'pkg-install') {
    notes.push('由包管理器安装到系统或用户环境');
  } else if (tool.kind === 'installer') {
    const installer = positionalTokens(rest).find((token) => /\.(?:exe|msi|msix)$/i.test(token));
    if (installer) push(installer, '安装程序');
    else notes.push('运行安装程序');
  }

  return { files, notes };
}

/** Shell redirection and PowerShell file output in the same segment. */
function redirectionTargets(rest, variables, env, cwd) {
  const files = [];
  const push = (raw) => {
    const item = makePath(raw, variables, env, cwd);
    if (item && !files.some((existing) => existing.path === item.path && existing.raw === item.raw)) files.push(item);
  };
  for (const match of rest.matchAll(/(?:^|\s)>>?\s*(?:"([^"]+)"|'([^']+)'|(\S+))/g)) {
    const candidate = match[1] ?? match[2] ?? match[3];
    if (candidate && !/^&/.test(candidate)) push(candidate);
  }
  for (const match of rest.matchAll(/(?:Out-File|Tee-Object|Set-Content)\s+(?:-FilePath\s+)?(?:"([^"]+)"|'([^']+)'|(\S+))/gi)) {
    const candidate = match[1] ?? match[2] ?? match[3];
    if (candidate && !/^-/.test(candidate)) push(candidate);
  }
  return files;
}

/**
 * Find download commands and their destination files in one shell command.
 * Returns an array of descriptors, empty when the command contains no download tool.
 */
export function extractDownloads(command, options = {}) {
  if (typeof command !== 'string' || !command.trim()) return [];
  const cwd = typeof options.cwd === 'string' && options.cwd ? options.cwd : process.cwd();
  const env = options.env || process.env;
  const variables = variableMap(command);
  const allUrls = cleanUrls(command);
  const found = [];

  for (const segment of segments(command)) {
    if (segment.startsWith('#')) continue;
    const head = commandHead(segment);
    if (/^(?:Get-Command|command\s+-v|which|where\s+|echo|Write-Output|Write-Host)\b/i.test(head)) continue;
    const tool = detectTool(head);
    if (!tool) continue;
    // curl writes to stdout unless an output flag or shell redirect is present;
    // plain HTTP API calls are not file downloads.
    const redirect = /(?:^|\s)>>?\s*(?:"[^"]+"|'[^']+'|\S+)/.test(tool.rest);
    const savesFile = tool.kind !== 'curl'
      || redirect
      || hasFlag(tool.rest, ['-o', '-O', '--output', '--output-dir', '--output-directory', '--remote-name']);
    if (!savesFile) continue;
    const urls = cleanUrls(segment);
    const { files, notes } = targetsFor(tool, tool.rest, urls.length ? urls : allUrls, variables, env, cwd);
    if (!files.length) {
      for (const extra of redirectionTargets(tool.rest, variables, env, cwd)) {
        if (!files.some((existing) => existing.path === extra.path)) files.push(extra);
      }
    }
    const isDownload = categoryOf(tool) === 'download';
    if (isDownload && !urls.length) notes.push('下载链接来自变量或脚本计算');
    if (isDownload && !files.length) notes.push('未指定输出文件（输出到标准输出或内存）');
    found.push({
      kind: tool.kind,
      label: tool.label,
      category: categoryOf(tool),
      urls: urls.length ? urls : allUrls.slice(0, 5),
      files,
      note: notes.join('；') || null,
    });
  }
  return found;
}

export function countFiles(downloads) {
  const unique = new Set();
  for (const item of downloads || []) {
    for (const file of item.files || []) unique.add(file.path);
  }
  return unique.size;
}

export function flattenFiles(downloads) {
  const files = [];
  for (const item of downloads || []) {
    for (const file of item.files || []) {
      if (!files.some((existing) => existing.path === file.path)) files.push(file);
    }
  }
  return files;
}
