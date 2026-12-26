window.__ModuleLoader__.load({
  id: '@local/dsh-download-ledger',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = React;

    const NS = 'dshDownloadLedger';
    const PANEL_ID = 'download-ledger';
    const API = '/download-ledger/api';
    const POLL_MS = 2000;
    const HIGHLIGHT_MS = 3000;
    const SEARCH_MIN = 2;

    const zh = {
      sidebarLabel: '下载记录',
      title: '下载记录',
      subtitle: '所有对话中执行的下载、安装、解压命令与文件保存位置，实时保存，方便查找与管理。',
      liveOn: '实时保存',
      liveOff: '已暂停',
      liveStale: '刷新失败',
      pause: '暂停',
      resume: '继续',
      refresh: '刷新',
      retry: '重试',
      loading: '加载中…',
      totalOperations: '操作记录',
      totalFiles: '下载文件',
      totalSessions: '对话',
      latestDownload: '最近下载',
      searchPlaceholder: '搜索命令、文件名、路径或链接…',
      searchFilesPlaceholder: '搜索文件名、路径、链接或对话…',
      searchHint: '输入至少 2 个字符搜索全部下载记录。',
      searching: '搜索中…',
      noResults: '没有匹配的下载记录。',
      emptyTitle: '还没有记录到下载',
      emptyBody: '在对话中执行 curl、wget、Invoke-WebRequest、git clone、pip/npm install 或解压命令，记录会出现在这里。',
      tabCommands: '按对话',
      tabFiles: '文件位置',
      allConversations: '全部对话',
      commands: '条操作记录',
      files: '个文件',
      copy: '复制',
      copyPath: '复制路径',
      copied: '已复制',
      pressCopy: '已选中，按 Ctrl+C',
      cwd: '工作目录',
      truncated: '命令已截断到 200,000 个字符。',
      urls: '下载链接',
      destination: '保存位置',
      exists: '文件存在',
      dirExists: '目录存在',
      missing: '文件已不存在',
      unresolved: '路径待确认',
      filterAll: '全部',
      filterExists: '仍存在',
      filterMissing: '已缺失',
      filterUnresolved: '待确认',
      filterCategoryAll: '全部类型',
      categoryDownload: '下载',
      categoryInstall: '安装',
      categoryExtract: '解压',
      clearSearch: '清除搜索',
      filesCapped: '共 {total} 个文件，仅显示前 {shown} 个。',
      sortNewest: '改为最新在前',
      sortOldest: '改为最早在前',
      newestFirst: '最新在前',
      oldestFirst: '最早在前',
      openConversation: '打开对话',
      openFailed: '无法打开这个对话：{error}',
      resultCount: '条结果',
      resultCapped: '共 {total} 条，仅显示前 {shown} 条。',
      newCommands: '新增 {count} 条',
      backfillRunning: '正在整理已有对话…（{processed}/{total}）',
      backfillDone: '历史整理完成，共补录 {count} 条操作记录。',
      backfillError: '历史整理失败',
      errorPrefix: '无法加载下载记录：',
      staleTitle: '暂时无法刷新，下面显示的是上一次成功获取的数据。',
      noFile: '未指定输出文件（输出到标准输出或内存）',
      noPaths: '当前筛选下没有文件。',
    };

    const en = {
      sidebarLabel: 'Downloads',
      title: 'Download ledger',
      subtitle: 'Download, install and extract commands plus destination paths across all conversations, saved in real time.',
      liveOn: 'Live',
      liveOff: 'Paused',
      liveStale: 'Refresh failed',
      pause: 'Pause',
      resume: 'Resume',
      refresh: 'Refresh',
      retry: 'Retry',
      loading: 'Loading…',
      totalOperations: 'Operations',
      totalFiles: 'Downloaded files',
      totalSessions: 'Conversations',
      latestDownload: 'Latest download',
      searchPlaceholder: 'Search commands, filenames, paths or URLs…',
      searchFilesPlaceholder: 'Search filenames, paths, URLs or conversations…',
      searchHint: 'Type at least 2 characters to search all download records.',
      searching: 'Searching…',
      noResults: 'No matching download records.',
      emptyTitle: 'No downloads recorded yet',
      emptyBody: 'Run curl, wget, Invoke-WebRequest, git clone, pip/npm install or an extract command in a conversation and it will appear here.',
      tabCommands: 'By conversation',
      tabFiles: 'File locations',
      allConversations: 'All conversations',
      commands: 'operations',
      files: 'files',
      copy: 'Copy',
      copyPath: 'Copy path',
      copied: 'Copied',
      pressCopy: 'Selected — press Ctrl+C',
      cwd: 'Working directory',
      truncated: 'Command truncated at 200,000 characters.',
      urls: 'URLs',
      destination: 'Saved to',
      exists: 'File exists',
      dirExists: 'Directory exists',
      missing: 'File missing',
      unresolved: 'Path unconfirmed',
      filterAll: 'All',
      filterExists: 'Still exists',
      filterMissing: 'Missing',
      filterUnresolved: 'Unconfirmed',
      filterCategoryAll: 'All types',
      categoryDownload: 'Download',
      categoryInstall: 'Install',
      categoryExtract: 'Extract',
      clearSearch: 'Clear search',
      filesCapped: 'Showing the first {shown} of {total} files.',
      sortNewest: 'Switch to newest first',
      sortOldest: 'Switch to oldest first',
      newestFirst: 'Newest first',
      oldestFirst: 'Oldest first',
      openConversation: 'Open conversation',
      openFailed: 'Could not open this conversation: {error}',
      resultCount: 'results',
      resultCapped: 'Showing the first {shown} of {total}.',
      newCommands: '{count} new',
      backfillRunning: 'Indexing existing conversations… ({processed}/{total})',
      backfillDone: 'History indexed; {count} operations added.',
      backfillError: 'History indexing failed',
      errorPrefix: 'Could not load download ledger: ',
      staleTitle: 'Refreshing failed; showing the last successful data.',
      noFile: 'No output file specified (stdout or memory)',
      noPaths: 'No files match the current filter.',
    };

    function Icon({ size = 20 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, [
        h('path', { key: 'shaft', d: 'M12 3v11' }),
        h('path', { key: 'arrow', d: 'M7.5 10.5L12 15l4.5-4.5' }),
        h('path', { key: 'tray', d: 'M4 16.5V19a2 2 0 002 2h12a2 2 0 002-2v-2.5' }),
      ]);
    }

    function formatTime(value) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '';
      return date.toLocaleString([], {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    }

    function formatRange(first, last) {
      if (!first || !last) return '';
      const start = new Date(first);
      const end = new Date(last);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
      if (start.toDateString() === end.toDateString()) {
        return `${start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      }
      return `${start.toLocaleDateString([], { month: '2-digit', day: '2-digit' })} – ${end.toLocaleDateString([], { month: '2-digit', day: '2-digit' })}`;
    }

    function formatSize(size) {
      if (typeof size !== 'number' || !Number.isFinite(size)) return '';
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
      if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
      return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`;
    }

    function kindLabel(kind) {
      const labels = {
        curl: 'curl',
        wget: 'wget',
        powershell: 'PowerShell',
        aria2: 'aria2c',
        axel: 'axel',
        bits: 'BITS',
        'git-clone': 'git clone',
        'expand-archive': 'Expand-Archive',
        'tar-extract': 'tar',
        '7z-extract': '7z',
        unzip: 'unzip',
        'pip-install': 'pip install',
        'npm-install': 'npm / pnpm / yarn',
        'pkg-install': 'Package manager',
        installer: 'Installer',
      };
      return labels[kind] || 'Download';
    }

    function categoryOf(item) {
      if (item?.category) return item.category;
      if (/(?:install|msiexec)/i.test(item?.kind || '')) return 'install';
      if (/(?:archive|tar|7z|unzip)/i.test(item?.kind || '')) return 'extract';
      return 'download';
    }

    function categoryOfEntry(entry) {
      const items = entry?.downloads || [];
      if (items.some((item) => categoryOf(item) === 'install')) return 'install';
      if (items.some((item) => categoryOf(item) === 'extract')) return 'extract';
      return 'download';
    }

    function entryKey(entry) {
      return `${entry.sessionId}:${entry.seq}`;
    }

    function CommandBlock({ text }) {
      const ref = useRef(null);
      const [scrollable, setScrollable] = useState(false);
      useLayoutEffect(() => {
        const node = ref.current;
        if (!node) return undefined;
        const measure = () => setScrollable(node.scrollHeight > node.clientHeight + 1);
        measure();
        if (typeof ResizeObserver !== 'function') return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
      }, [text]);
      return h('pre', {
        ref,
        className: 'dl-command',
        tabIndex: scrollable ? 0 : undefined,
      }, text);
    }

    function Panel({ t, openSession }) {
      const [state, setState] = useState(null);
      const [selectedId, setSelectedId] = useState(null);
      const [entries, setEntries] = useState([]);
      const [sessionTitle, setSessionTitle] = useState('');
      const [files, setFiles] = useState([]);
      const [query, setQuery] = useState('');
      const [search, setSearch] = useState(null);
      const [searching, setSearching] = useState(false);
      const [view, setView] = useState('commands');
      const [fileFilter, setFileFilter] = useState('all');
      const [categoryFilter, setCategoryFilter] = useState('all');
      const [autoRefresh, setAutoRefresh] = useState(true);
      const [loading, setLoading] = useState(true);
      const [error, setError] = useState(null);
      const [entriesError, setEntriesError] = useState(null);
      const [searchError, setSearchError] = useState(null);
      const [openError, setOpenError] = useState(null);
      const [copiedId, setCopiedId] = useState(null);
      const [newIds, setNewIds] = useState(() => new Set());
      const [deltas, setDeltas] = useState(() => ({}));
      const [sortAsc, setSortAsc] = useState(true);
      const [backfillNotice, setBackfillNotice] = useState(null);

      const stateRequest = useRef(0);
      const entriesRequest = useRef(0);
      const searchRequest = useRef(0);
      const knownIds = useRef(new Set());
      const cursor = useRef(0);
      const newTimer = useRef(null);
      const copyTimer = useRef(null);
      const noticeTimer = useRef(null);
      const counts = useRef({});
      const noticedBackfill = useRef(null);
      const deltaTimer = useRef(null);

      const fetchJson = useCallback(async (path, signal) => {
        const response = await fetch(path, {
          cache: 'no-store',
          signal,
          headers: { 'x-download-ledger-request': '1' },
        });
        const text = await response.text();
        let value = null;
        try {
          value = text ? JSON.parse(text) : null;
        } catch {
          value = null;
        }
        if (!response.ok) throw new Error(value?.error || `HTTP ${response.status}`);
        return value;
      }, []);

      const loadState = useCallback(async (signal) => {
        const request = ++stateRequest.current;
        try {
          const value = await fetchJson(`${API}/state`, signal);
          if (request !== stateRequest.current) return;
          setState(value);
          setError(null);
          setLoading(false);
          const next = {};
          for (const group of value.groups || []) next[group.sessionId] = group.count;
          const changed = {};
          let any = false;
          for (const id of Object.keys(next)) {
            const before = counts.current[id];
            if (before === undefined) continue;
            if (next[id] > before) {
              changed[id] = next[id] - before;
              any = true;
            }
          }
          counts.current = next;
          if (any) setDeltas((current) => ({ ...current, ...changed }));
          if (any) {
            if (deltaTimer.current) clearTimeout(deltaTimer.current);
            deltaTimer.current = setTimeout(() => setDeltas({}), 10000);
          }
          if (value.backfill && value.backfill.done && value.backfill.commands > 0
            && Date.now() - (value.backfill.finishedAt || 0) < 8000) {
            if (noticedBackfill.current !== value.backfill.finishedAt) {
              noticedBackfill.current = value.backfill.finishedAt;
              setBackfillNotice(value.backfill.commands);
              if (noticeTimer.current) clearTimeout(noticeTimer.current);
              noticeTimer.current = setTimeout(() => setBackfillNotice(null), 8000);
            }
          }
        } catch (err) {
          if (err?.name === 'AbortError') return;
          if (request === stateRequest.current) {
            setError(err.message);
            setLoading(false);
          }
        }
      }, [fetchJson]);

      const loadEntries = useCallback(async (sessionId, signal, reset) => {
        if (!sessionId) {
          setEntries([]);
          setSessionTitle('');
          cursor.current = 0;
          return;
        }
        const request = ++entriesRequest.current;
        const since = reset ? 0 : cursor.current;
        const suffix = since > 0 ? `&sinceSeq=${since}` : '';
        try {
          const value = await fetchJson(`${API}/session?sessionId=${encodeURIComponent(sessionId)}${suffix}`, signal);
          if (request !== entriesRequest.current) return;
          const incoming = value.entries || [];
          if (reset) {
            knownIds.current = new Set(incoming.map(entryKey));
            setEntries(incoming);
          } else if (incoming.length) {
            const fresh = new Set();
            for (const entry of incoming) {
              const key = entryKey(entry);
              if (knownIds.current.has(key)) continue;
              knownIds.current.add(key);
              fresh.add(key);
            }
            if (fresh.size) {
              setNewIds(fresh);
              if (newTimer.current) clearTimeout(newTimer.current);
              newTimer.current = setTimeout(() => setNewIds(new Set()), HIGHLIGHT_MS);
            }
            setEntries((current) => {
              const merged = [...current, ...incoming];
              merged.sort((a, b) => a.seq - b.seq);
              return merged;
            });
          }
          cursor.current = typeof value.cursor === 'number' ? value.cursor : since;
          setSessionTitle(value.title || '');
          setEntriesError(null);
        } catch (err) {
          if (err?.name === 'AbortError') return;
          if (request === entriesRequest.current) setEntriesError(err.message);
        }
      }, [fetchJson]);

      const loadFiles = useCallback(async (signal) => {
        try {
          const value = await fetchJson(`${API}/files?limit=2000`, signal);
          setFiles(value.files || []);
        } catch (err) {
          if (err?.name !== 'AbortError') setError(err.message);
        }
      }, [fetchJson]);

      const loadSearch = useCallback(async (text, signal) => {
        const trimmed = text.trim();
        if (trimmed.length < SEARCH_MIN) {
          setSearch(null);
          setSearching(false);
          setSearchError(null);
          return;
        }
        const request = ++searchRequest.current;
        setSearching(true);
        try {
          const value = await fetchJson(`${API}/search?q=${encodeURIComponent(trimmed)}&limit=200`, signal);
          if (request !== searchRequest.current) return;
          setSearch(value);
          setSearchError(null);
          setSearching(false);
        } catch (err) {
          if (err?.name === 'AbortError') return;
          if (request === searchRequest.current) {
            setSearchError(err.message);
            setSearching(false);
          }
        }
      }, [fetchJson]);

      useEffect(() => {
        const controller = new AbortController();
        void loadState(controller.signal);
        void loadFiles(controller.signal);
        return () => controller.abort();
      }, [loadState, loadFiles]);

      useEffect(() => {
        if (!selectedId) return undefined;
        const controller = new AbortController();
        cursor.current = 0;
        knownIds.current = new Set();
        setEntries([]);
        setEntriesError(null);
        void loadEntries(selectedId, controller.signal, true);
        return () => controller.abort();
      }, [selectedId, loadEntries]);

      useEffect(() => {
        if (!autoRefresh) return undefined;
        const controller = new AbortController();
        const timer = setInterval(() => {
          void loadState(controller.signal);
          void loadFiles(controller.signal);
          if (selectedId) void loadEntries(selectedId, controller.signal, false);
        }, POLL_MS);
        return () => {
          clearInterval(timer);
          controller.abort();
        };
      }, [autoRefresh, loadState, loadFiles, loadEntries, selectedId]);

      useEffect(() => {
        const text = query.trim();
        if (text.length < SEARCH_MIN || view !== 'commands') {
          setSearch(null);
          setSearching(false);
          setSearchError(null);
          return undefined;
        }
        const controller = new AbortController();
        setSearch(null);
        setSearching(true);
        const timer = setTimeout(() => {
          void loadSearch(text, controller.signal);
        }, 300);
        return () => {
          clearTimeout(timer);
          controller.abort();
        };
      }, [query, view, loadSearch]);

      useEffect(() => {
        if (!state?.groups?.length) return;
        if (!selectedId || !state.groups.some((group) => group.sessionId === selectedId)) {
          setSelectedId(state.groups[0].sessionId);
        }
      }, [state, selectedId]);

      useEffect(() => () => {
        if (newTimer.current) clearTimeout(newTimer.current);
        if (copyTimer.current) clearTimeout(copyTimer.current);
        if (noticeTimer.current) clearTimeout(noticeTimer.current);
        if (deltaTimer.current) clearTimeout(deltaTimer.current);
      }, []);

      const copy = useCallback(async (value, event, key) => {
        let copied = false;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(value);
            copied = true;
          }
        } catch {
          copied = false;
        }
        if (!copied) {
          const node = event?.currentTarget?.closest?.('article, .dl-file-row, .dl-cmd');
          const target = node?.querySelector?.('pre, .dl-path-text');
          if (target) {
            const range = document.createRange();
            range.selectNodeContents(target);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          }
        }
        setCopiedId(copied ? key : `selected:${key}`);
        if (copyTimer.current) clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopiedId(null), 1600);
      }, []);

      const open = useCallback((sessionId) => {
        setOpenError(null);
        try {
          if (!openSession) throw new Error('unavailable');
          openSession(sessionId);
        } catch (err) {
          setOpenError(err instanceof Error ? err.message : String(err));
        }
      }, [openSession]);

      const selectedGroup = useMemo(() => {
        if (!state?.groups) return null;
        return state.groups.find((group) => group.sessionId === selectedId) || null;
      }, [state, selectedId]);

      const visibleEntries = useMemo(() => {
        const list = [...entries];
        const filtered = categoryFilter === 'all'
          ? list
          : list.filter((entry) => categoryOfEntry(entry) === categoryFilter);
        filtered.sort((a, b) => (sortAsc ? a.seq - b.seq : b.seq - a.seq));
        return filtered;
      }, [entries, sortAsc, categoryFilter]);

      const searchResults = useMemo(() => {
        const list = search?.results || [];
        return categoryFilter === 'all'
          ? list
          : list.filter((result) => categoryOfEntry(result.entry) === categoryFilter);
      }, [search, categoryFilter]);

      const visibleFiles = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return files.filter((file) => {
          if (fileFilter === 'exists' && file.exists !== true) return false;
          if (fileFilter === 'missing' && file.exists !== false) return false;
          if (fileFilter === 'unresolved' && file.resolved !== false) return false;
          if (!needle) return true;
          return `${file.path}\n${file.raw || ''}\n${(file.urls || []).join('\n')}\n${file.title || ''}`
            .toLowerCase().includes(needle);
        });
      }, [files, fileFilter, query]);

      const trimmedQuery = query.trim();
      const searchingNow = view === 'commands' && trimmedQuery.length >= SEARCH_MIN;
      const categories = state?.categories || { download: 0, install: 0, extract: 0 };
      const totalDownloads = state?.totalDownloads ?? 0;
      const totalFiles = state?.totalFiles ?? 0;
      const totalSessions = state?.totalSessions ?? 0;
      const lastEntryAt = state?.lastEntryAt ?? 0;
      const detailTitle = selectedGroup?.title || sessionTitle || '';
      const detailCwd = selectedGroup?.cwd || entries.find((entry) => entry.cwd)?.cwd || '';
      const backfill = state?.backfill;
      const status = error ? 'stale' : autoRefresh ? 'live' : 'paused';
      const sortText = sortAsc ? t('oldestFirst') : t('newestFirst');
      const sortAction = sortAsc ? t('sortNewest') : t('sortOldest');

      const retry = useCallback(() => {
        void loadState();
        void loadFiles();
        if (selectedId) void loadEntries(selectedId, undefined, true);
      }, [loadState, loadFiles, loadEntries, selectedId]);

      const renderFiles = (list) => h('div', { key: 'files', className: 'dl-files' }, list.map((file) => {
        const key = `file:${file.path}`;
        const statusKey = file.exists === true ? 'exists' : file.exists === false ? 'missing' : 'unresolved';
        const statusLabel = file.exists === true
          ? (file.isDirectory ? t('dirExists') : t('exists'))
          : file.exists === false ? t('missing') : t('unresolved');
        return h('article', { key, className: 'dl-file-row' }, [
          h('div', { key: 'head', className: 'dl-file-head' }, [
            h('span', { key: 'status', className: `dl-status is-${statusKey}` }, statusLabel),
            file.size !== null && file.size !== undefined
              ? h('span', { key: 'size', className: 'dl-size' }, formatSize(file.size)) : null,
            h('time', {
              key: 'time',
              className: 'dl-time',
              dateTime: new Date(file.lastAt).toISOString(),
            }, formatTime(file.lastAt)),
            h('button', {
              key: 'copy',
              type: 'button',
              className: 'dl-button dl-copy',
              onClick: (event) => copy(file.path, event, key),
            }, copiedId === key ? t('copied') : copiedId === `selected:${key}` ? t('pressCopy') : t('copyPath')),
          ]),
          h('div', { key: 'path', className: 'dl-path-text' }, file.path),
          file.raw && file.raw !== file.path ? h('div', { key: 'raw', className: 'dl-note' }, `${t('destination')}: ${file.raw}`) : null,
          (file.urls || []).length ? h('div', { key: 'urls', className: 'dl-note' }, `${t('urls')}: ${file.urls.join(' · ')}`) : null,
          h('div', { key: 'source', className: 'dl-file-source' }, [
            h('span', { key: 'title' }, file.title || ''),
            h('button', {
              key: 'open',
              type: 'button',
              className: 'dl-link',
              onClick: () => open(file.sessionId),
            }, t('openConversation')),
          ]),
          file.note ? h('div', { key: 'note', className: 'dl-note' }, file.note) : null,
        ]);
      }));

      const renderEntry = (entry) => {
        const key = entryKey(entry);
        return h('article', { key, className: `dl-cmd ${newIds.has(key) ? 'is-new' : ''}` }, [
          h('div', { key: 'head', className: 'dl-cmd-head' }, [
            h('span', { key: 'tool', className: 'dl-tool' }, toolName(entry.tool)),
            h('time', {
              key: 'time',
              className: 'dl-time',
              dateTime: new Date(entry.time).toISOString(),
            }, formatTime(entry.time)),
            h('span', { key: 'seq', className: 'dl-seq' }, `#${entry.seq}`),
            h('button', {
              key: 'copy',
              type: 'button',
              className: 'dl-button dl-copy',
              onClick: (event) => copy(entry.command, event, key),
            }, copiedId === key ? t('copied') : copiedId === `selected:${key}` ? t('pressCopy') : t('copy')),
          ]),
          entry.description ? h('div', { key: 'desc', className: 'dl-desc' }, entry.description) : null,
          h(CommandBlock, { key: 'command', text: entry.command }),
          entry.commandTruncated ? h('div', { key: 'truncated', className: 'dl-cwd' }, t('truncated')) : null,
          entry.cwd ? h('div', { key: 'cwd', className: 'dl-cwd' }, `${t('cwd')}: ${entry.cwd}`) : null,
          ...(entry.downloads || []).map((item, index) => h('div', { key: `dl-${index}`, className: 'dl-download' }, [
            h('div', { key: 'kind', className: 'dl-download-head' }, [
              h('span', { key: 'category', className: `dl-category is-${categoryOf(item)}` },
                categoryOf(item) === 'install' ? t('categoryInstall') : categoryOf(item) === 'extract' ? t('categoryExtract') : t('categoryDownload')),
              h('span', { key: 'badge', className: 'dl-kind' }, kindLabel(item.kind)),
              ...(item.urls || []).map((url, urlIndex) => h('span', { key: `url-${urlIndex}`, className: 'dl-url' }, url)),
            ]),
            (item.files || []).length
              ? h('div', { key: 'files', className: 'dl-destinations' }, item.files.map((file, fileIndex) => {
                const fk = `${key}:${index}:${fileIndex}`;
                const statusKey = file.exists === true ? 'exists' : file.exists === false ? 'missing' : 'unresolved';
                const statusLabel = file.exists === true
                  ? (file.isDirectory ? t('dirExists') : t('exists'))
                  : file.exists === false ? t('missing') : t('unresolved');
                return h('div', { key: fk, className: 'dl-destination' }, [
                  h('span', { key: 'status', className: `dl-status is-${statusKey}` }, statusLabel),
                  h('span', { key: 'path', className: 'dl-path-text' }, file.path),
                  file.size !== null && file.size !== undefined
                    ? h('span', { key: 'size', className: 'dl-size' }, formatSize(file.size)) : null,
                  file.note ? h('span', { key: 'note', className: 'dl-note' }, file.note) : null,
                  h('button', {
                    key: 'copy',
                    type: 'button',
                    className: 'dl-button dl-copy',
                    onClick: (event) => copy(file.path, event, fk),
                  }, copiedId === fk ? t('copied') : copiedId === `selected:${fk}` ? t('pressCopy') : t('copyPath')),
                ]);
              }))
              : h('div', { key: 'nofile', className: 'dl-note' }, categoryOf(item) === 'download' ? t('noFile') : ''),
            item.note ? h('div', { key: 'note', className: 'dl-note' }, item.note) : null,
          ])),
        ]);
      };

      return h('div', { className: 'dl-page' }, [
        h('style', { key: 'style' }, CSS),
        h('header', { key: 'head', className: 'dl-head' }, [
          h('div', { key: 'heading' }, [
            h('h1', { className: 'dl-title' }, t('title')),
            h('p', { className: 'dl-subtitle' }, t('subtitle')),
          ]),
          h('div', { key: 'actions', className: 'dl-head-actions' }, [
            h('span', {
              key: 'live',
              className: `dl-live is-${status}`,
              'aria-live': 'polite',
            }, [
              h('i', { key: 'dot' }),
              status === 'live' ? t('liveOn') : status === 'stale' ? t('liveStale') : t('liveOff'),
            ]),
            h('button', {
              key: 'toggle',
              type: 'button',
              className: 'dl-button',
              onClick: () => setAutoRefresh((value) => !value),
            }, autoRefresh ? t('pause') : t('resume')),
            h('button', { key: 'refresh', type: 'button', className: 'dl-button', onClick: retry }, t('refresh')),
          ]),
        ]),
        h('div', { key: 'stats', className: 'dl-stats' }, [
          h('div', { key: 'downloads', className: 'dl-stat' }, [
            h('span', { key: 'label', className: 'dl-stat-label' }, t('totalOperations')),
            h('span', { key: 'value', className: 'dl-stat-value' }, String(totalDownloads)),
            h('span', { key: 'breakdown', className: 'dl-stat-sub' },
              `${t('categoryDownload')} ${categories.download ?? 0} · ${t('categoryInstall')} ${categories.install ?? 0} · ${t('categoryExtract')} ${categories.extract ?? 0}`),
          ]),
          h('div', { key: 'files', className: 'dl-stat' }, [
            h('span', { key: 'label', className: 'dl-stat-label' }, t('totalFiles')),
            h('span', { key: 'value', className: 'dl-stat-value' }, String(totalFiles)),
          ]),
          h('div', { key: 'sessions', className: 'dl-stat' }, [
            h('span', { key: 'label', className: 'dl-stat-label' }, t('totalSessions')),
            h('span', { key: 'value', className: 'dl-stat-value' }, String(totalSessions)),
          ]),
          h('div', { key: 'latest', className: 'dl-stat' }, [
            h('span', { key: 'label', className: 'dl-stat-label' }, t('latestDownload')),
            h('span', { key: 'value', className: 'dl-stat-value is-time' }, lastEntryAt ? formatTime(lastEntryAt) : '—'),
          ]),
        ]),
        h('div', { key: 'toolbar', className: 'dl-toolbar' }, [
          h('div', { key: 'views', className: 'dl-tabs', role: 'tablist' }, [
            h('button', {
              key: 'commands',
              type: 'button',
              role: 'tab',
              'aria-selected': view === 'commands',
              className: `dl-tab ${view === 'commands' ? 'is-active' : ''}`,
              onClick: () => setView('commands'),
            }, t('tabCommands')),
            h('button', {
              key: 'files',
              type: 'button',
              role: 'tab',
              'aria-selected': view === 'files',
              className: `dl-tab ${view === 'files' ? 'is-active' : ''}`,
              onClick: () => setView('files'),
            }, t('tabFiles')),
          ]),
          h('label', { key: 'search', className: 'dl-search' }, [
            h('svg', {
              key: 'icon',
              width: 15,
              height: 15,
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.8,
              strokeLinecap: 'round',
              'aria-hidden': true,
            }, h('path', { d: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5 3l4 4' })),
            h('input', {
              key: 'input',
              type: 'search',
              value: query,
              placeholder: view === 'files' ? t('searchFilesPlaceholder') : t('searchPlaceholder'),
              onChange: (event) => setQuery(event.target.value),
              'aria-label': view === 'files' ? t('searchFilesPlaceholder') : t('searchPlaceholder'),
            }),
            query ? h('button', {
              key: 'clear',
              type: 'button',
              className: 'dl-icon-button',
              onClick: () => setQuery(''),
              title: t('clearSearch'),
              'aria-label': t('clearSearch'),
            }, '×') : null,
          ]),
          view === 'files'
            ? h('div', { key: 'filter', className: 'dl-tabs' }, [
              ['all', t('filterAll')],
              ['exists', t('filterExists')],
              ['missing', t('filterMissing')],
              ['unresolved', t('filterUnresolved')],
            ].map(([mode, label]) => h('button', {
              key: mode,
              type: 'button',
              'aria-pressed': fileFilter === mode ? 'true' : 'false',
              className: `dl-tab ${fileFilter === mode ? 'is-active' : ''}`,
              onClick: () => setFileFilter(mode),
            }, label)))
            : h('button', {
              key: 'sort',
              type: 'button',
              className: 'dl-button',
              onClick: () => setSortAsc((value) => !value),
              title: sortAction,
              'aria-label': `${sortText} — ${sortAction}`,
            }, sortText),
            view === 'commands'
              ? h('div', { key: 'category-filter', className: 'dl-tabs' }, [
                ['all', `${t('filterCategoryAll')} ${totalDownloads}`],
                ['download', `${t('categoryDownload')} ${categories.download ?? 0}`],
                ['install', `${t('categoryInstall')} ${categories.install ?? 0}`],
                ['extract', `${t('categoryExtract')} ${categories.extract ?? 0}`],
              ].map(([mode, label]) => h('button', {
                key: mode,
                type: 'button',
                'aria-pressed': categoryFilter === mode ? 'true' : 'false',
                className: `dl-tab ${categoryFilter === mode ? 'is-active' : ''}`,
                onClick: () => setCategoryFilter(mode),
              }, label)))
              : null,
        ]),
        backfill?.running ? h('div', {
          key: 'backfill',
          className: 'dl-banner',
          'aria-live': 'polite',
        }, backfill.sessions > 0
          ? t('backfillRunning', {
            processed: String(backfill.scanned ?? 0),
            total: String(backfill.sessions),
          })
          : t('loading')) : null,
        backfillNotice !== null && !backfill?.running ? h('div', {
          key: 'backfill-done',
          className: 'dl-banner is-ok',
          'aria-live': 'polite',
        }, t('backfillDone', { count: String(backfillNotice) })) : null,
        backfill?.error && !backfill.running ? h('div', {
          key: 'backfill-error',
          className: 'dl-banner is-warn',
        }, `${t('backfillError')}: ${backfill.error}`) : null,
        error && state ? h('div', { key: 'stale', className: 'dl-banner is-warn', role: 'status' }, [
          h('span', { key: 'text' }, t('staleTitle')),
          h('button', { key: 'retry', type: 'button', className: 'dl-button', onClick: retry }, t('retry')),
        ]) : null,
        error && !state ? h('div', { key: 'error', className: 'dl-error' }, [
          h('span', { key: 'text' }, `${t('errorPrefix')}${error}`),
          h('button', { key: 'retry', type: 'button', className: 'dl-button', onClick: retry }, t('retry')),
        ]) : null,
        loading && !state ? h('div', { key: 'loading', className: 'dl-loading' }, t('loading')) : null,
        state ? h('div', { key: 'body', className: 'dl-body' }, view === 'files'
          ? h('section', { key: 'all-files', className: 'dl-detail' }, [
            h('div', { key: 'head', className: 'dl-detail-head' }, [
              h('div', { key: 'heading' }, [
                h('h2', { className: 'dl-detail-title' }, t('tabFiles')),
                h('p', { key: 'meta', className: 'dl-detail-meta' }, `${visibleFiles.length} / ${files.length} ${t('files')}`),
                state.totalFiles > files.length
                  ? h('p', { key: 'cap', className: 'dl-note' }, t('filesCapped', { shown: String(files.length), total: String(state.totalFiles) }))
                  : null,
              ]),
            ]),
            visibleFiles.length ? renderFiles(visibleFiles)
              : trimmedQuery.length < SEARCH_MIN
                ? h('div', { key: 'hint', className: 'dl-empty' }, [
                  h('div', { key: 'icon', className: 'dl-empty-icon' }, h(Icon, { size: 40 })),
                  h('h2', { key: 'title' }, trimmedQuery.length === 1 ? t('searchHint') : t('noPaths')),
                  h('p', { key: 'body' }, t('emptyBody')),
                ])
                : h('div', { key: 'empty', className: 'dl-empty' }, [
              h('div', { key: 'icon', className: 'dl-empty-icon' }, h(Icon, { size: 40 })),
              h('h2', { key: 'title' }, trimmedQuery ? t('noResults') : t('noPaths')),
              h('p', { key: 'body' }, t('searchHint')),
            ]),
          ])
          : [
            h('aside', { key: 'groups', className: 'dl-groups', 'aria-label': t('allConversations') }, [
              h('div', { key: 'head', className: 'dl-groups-head' }, t('allConversations')),
              state.groups.length ? state.groups.map((group) => {
                const delta = deltas[group.sessionId];
                return h('button', {
                  key: group.sessionId,
                  type: 'button',
                  className: `dl-group ${group.sessionId === selectedId ? 'is-selected' : ''}`,
                  'aria-current': group.sessionId === selectedId ? 'true' : undefined,
                  onClick: () => {
                    setSelectedId(group.sessionId);
                    setQuery('');
                    setDeltas((current) => {
                      if (!current[group.sessionId]) return current;
                      const updated = { ...current };
                      delete updated[group.sessionId];
                      return updated;
                    });
                  },
                }, [
                  h('span', { key: 'title', className: 'dl-group-title' }, group.title),
                  h('span', { key: 'meta', className: 'dl-group-meta' }, [
                    h('span', { key: 'count' }, `${group.count} ${t('commands')}`),
                    h('span', { key: 'range' }, formatRange(group.firstAt, group.lastAt)),
                  ]),
                  h('span', { key: 'files', className: 'dl-group-files' }, `${group.fileCount} ${t('files')}`),
                  delta ? h('span', { key: 'delta', className: 'dl-delta' }, t('newCommands', { count: String(delta) })) : null,
                ]);
              }) : h('div', { key: 'empty-groups', className: 'dl-empty is-small' }, t('emptyTitle')),
            ]),
            h('section', { key: 'detail', className: 'dl-detail' }, searchingNow
              ? h('div', { key: 'search-results' }, [
                h('div', { key: 'head', className: 'dl-detail-head' }, [
                  h('div', { key: 'heading' }, [
                    h('h2', { className: 'dl-detail-title' }, t('searching')),
                    h('p', { key: 'meta', className: 'dl-detail-meta' }, search
                      ? (search.truncated
                        ? t('resultCapped', { shown: String(searchResults.length), total: String(search.total) })
                        : `${searchResults.length} ${t('resultCount')}`)
                      : t('searching')),
                  ]),
                ]),
                searchError ? h('div', { key: 'search-error', className: 'dl-error' }, `${t('errorPrefix')}${searchError}`) : null,
                searchResults.length ? h('div', { key: 'list', className: 'dl-search-results' }, searchResults.map((result) => h('button', {
                  key: entryKey(result.entry),
                  type: 'button',
                  className: 'dl-result',
                  onClick: () => {
                    setSelectedId(result.sessionId);
                    setQuery('');
                  },
                }, [
                  h('span', { key: 'title', className: 'dl-result-title' }, result.title),
                  h('time', {
                    key: 'time',
                    className: 'dl-time',
                    dateTime: new Date(result.entry.time).toISOString(),
                  }, formatTime(result.entry.time)),
                  h('span', { key: 'command', className: 'dl-result-command' }, result.entry.command),
                ]))) : searching ? h('div', { key: 'searching', className: 'dl-loading' }, t('searching')) : h('div', {
                  key: 'empty',
                  className: 'dl-empty',
                }, [
                  h('div', { key: 'icon', className: 'dl-empty-icon' }, h(Icon, { size: 40 })),
                  h('h2', { key: 'title' }, t('noResults')),
                  h('p', { key: 'body' }, t('searchHint')),
                ]),
              ])
              : trimmedQuery.length === 1
                ? h('div', { key: 'hint', className: 'dl-empty' }, [
                  h('div', { key: 'icon', className: 'dl-empty-icon' }, h(Icon, { size: 40 })),
                  h('h2', { key: 'title' }, t('searchHint')),
                ])
                : !selectedId
                  ? h('div', { key: 'empty', className: 'dl-empty' }, [
                    h('div', { key: 'icon', className: 'dl-empty-icon' }, h(Icon, { size: 40 })),
                    h('h2', { key: 'title' }, t('emptyTitle')),
                    h('p', { key: 'body' }, t('emptyBody')),
                  ])
                  : [
                    h('div', { key: 'head', className: 'dl-detail-head' }, [
                      h('div', { key: 'heading' }, [
                        h('h2', { key: 'title', className: 'dl-detail-title' }, detailTitle),
                        h('p', { key: 'meta', className: 'dl-detail-meta' }, [
                          `${entries.length} ${t('commands')}`,
                          detailCwd ? ` · ${t('cwd')}: ${detailCwd}` : '',
                        ]),
                        openError ? h('p', { key: 'open-error', className: 'dl-detail-error' }, t('openFailed', { error: openError })) : null,
                      ]),
                      h('button', {
                        key: 'open',
                        type: 'button',
                        className: 'dl-button',
                        onClick: () => open(selectedId),
                      }, t('openConversation')),
                    ]),
                    entriesError ? h('div', { key: 'entries-error', className: 'dl-error' }, `${t('errorPrefix')}${entriesError}`) : null,
                    visibleEntries.length ? h('div', { key: 'commands', className: 'dl-commands' }, visibleEntries.map(renderEntry)) : h('div', {
                      key: 'empty',
                      className: 'dl-empty',
                    }, [
                      h('div', { key: 'icon', className: 'dl-empty-icon' }, h(Icon, { size: 40 })),
                      h('h2', { key: 'title' }, t('emptyTitle')),
                      h('p', { key: 'body' }, t('emptyBody')),
                    ]),
                  ]),
          ]) : null,
      ]);
    }

    function toolName(tool) {
      if (tool === 'pwsh' || tool === 'pwsh_persistent') return 'PowerShell';
      if (tool === 'bash' || tool === 'bash_persistent') return 'Bash';
      if (tool === 'terminal_send') return 'Terminal';
      return 'Shell';
    }

    const CSS = `
.dl-page {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  padding: 28px clamp(24px, 4vw, 48px) 0;
  color: var(--dsw-alias-label-primary);
  container-type: inline-size;
}
.dl-page *, .dl-page *::before, .dl-page *::after { box-sizing: border-box; }
.dl-head { display: flex; flex: none; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.dl-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; }
.dl-subtitle { margin: 6px 0 0; max-width: 720px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dl-head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dl-live { display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dl-live i { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); }
.dl-live.is-live i { background: var(--dsw-alias-state-success-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-success-primary) 18%, transparent); }
.dl-live.is-stale i { background: var(--dsw-alias-state-warn-primary); }
.dl-button { appearance: none; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); padding: 7px 11px; min-height: 28px; font: inherit; font-size: 12.5px; cursor: pointer; }
.dl-button:hover { border-color: var(--dsw-alias-brand-primary); }
.dl-button:active { background: var(--dsw-alias-bg-layer-1); }
.dl-button:focus-visible, .dl-icon-button:focus-visible, .dl-group:focus-visible, .dl-result:focus-visible, .dl-tab:focus-visible, .dl-link:focus-visible, .dl-command:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
  outline-offset: 2px;
}
.dl-stats { display: flex; flex: none; gap: 10px; flex-wrap: wrap; margin: 20px 0 14px; }
.dl-stat { min-width: 120px; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); }
.dl-stat-label { display: block; color: var(--dsw-alias-label-secondary); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }
.dl-stat-value { display: block; margin-top: 4px; font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
.dl-stat-value.is-time { font-size: 13px; line-height: 24px; }
.dl-stat-sub { display: block; margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 10.5px; line-height: 15px; white-space: nowrap; }
.dl-toolbar { display: flex; flex: none; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
.dl-tabs { display: inline-flex; align-items: center; gap: 3px; padding: 3px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; background: var(--dsw-alias-bg-layer-1); }
.dl-tab { appearance: none; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); padding: 6px 10px; font: inherit; font-size: 12.5px; cursor: pointer; }
.dl-tab.is-active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-weight: 600; }
.dl-search { display: flex; flex: 1; align-items: center; gap: 8px; min-width: 220px; height: 36px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 9px; background: var(--dsw-alias-bg-base); }
.dl-search:focus-within { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); }
.dl-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 13px; }
.dl-search input::placeholder { color: var(--dsw-alias-label-secondary); }
.dl-icon-button { appearance: none; display: inline-flex; align-items: center; justify-content: center; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 16px; line-height: 1; cursor: pointer; min-width: 24px; min-height: 24px; padding: 2px 4px; border-radius: 4px; }
.dl-icon-button:hover { background: var(--dsw-alias-bg-layer-2); }
.dl-icon-button:active { background: var(--dsw-alias-bg-base); }
.dl-banner { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 10px; margin: 0 0 12px; padding: 9px 12px; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent); border-radius: 8px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); color: var(--dsw-alias-label-primary); font-size: 12.5px; }
.dl-banner.is-ok { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent); }
.dl-banner.is-warn { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent); }
.dl-body { display: grid; flex: 1; min-height: 0; grid-template-columns: minmax(220px, 300px) minmax(0, 1fr); gap: 14px; align-items: stretch; }
.dl-groups { display: flex; flex-direction: column; min-height: 0; overflow: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.dl-groups-head { flex: none; padding: 10px 12px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }
.dl-group { position: relative; display: block; width: 100%; padding: 11px 12px; border: 0; border-bottom: 1px solid var(--dsw-alias-border-l1); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.dl-group:last-child { border-bottom: 0; }
.dl-group:hover { background: var(--dsw-alias-bg-layer-2); }
.dl-group.is-selected { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); box-shadow: inset 3px 0 0 var(--dsw-alias-brand-primary); }
.dl-group-title { display: block; overflow: hidden; font-size: 13px; font-weight: 600; line-height: 18px; text-overflow: ellipsis; white-space: nowrap; }
.dl-group-meta { display: flex; justify-content: space-between; gap: 8px; margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.dl-group-files { display: block; margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.dl-delta { position: absolute; top: 10px; right: 10px; padding: 1px 6px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); color: var(--dsw-alias-brand-primary); font-size: 10.5px; font-weight: 600; }
.dl-detail { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.dl-detail-head { display: flex; flex: none; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dl-detail-title { margin: 0; font-size: 15px; line-height: 22px; font-weight: 600; }
.dl-detail-meta { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }
.dl-detail-error { margin: 4px 0 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dl-commands, .dl-files { display: flex; flex-direction: column; }
.dl-cmd, .dl-file-row { padding: 13px 16px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dl-cmd:last-child, .dl-file-row:last-child { border-bottom: 0; }
.dl-cmd.is-new { animation: dl-flash 2.4s ease-out; }
@keyframes dl-flash { 0% { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); } 100% { background: transparent; } }
.dl-cmd-head, .dl-file-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dl-tool { display: inline-flex; padding: 2px 7px; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent); border-radius: 5px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); color: var(--dsw-alias-brand-primary); font-size: 10.5px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
.dl-kind { display: inline-flex; padding: 2px 7px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 5px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 10.5px; font-weight: 600; }
.dl-category { display: inline-flex; padding: 2px 7px; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent); border-radius: 5px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); color: var(--dsw-alias-brand-primary); font-size: 10.5px; font-weight: 600; }
.dl-category.is-install { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent); color: var(--dsw-alias-state-success-primary); }
.dl-category.is-extract { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent); color: var(--dsw-alias-state-warn-primary); }
.dl-time { color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-variant-numeric: tabular-nums; }
.dl-seq, .dl-size { color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.dl-copy { margin-left: auto; padding: 4px 8px; min-height: 24px; display: inline-flex; align-items: center; font-size: 11.5px; }
.dl-desc { margin: 7px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 18px; }
.dl-command { max-height: 260px; margin: 8px 0 0; padding: 10px 11px; overflow: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-base); color: inherit; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; white-space: pre-wrap; }
.dl-cwd { margin-top: 7px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.dl-download { margin-top: 10px; padding: 9px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-base); }
.dl-download-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.dl-url { color: var(--dsw-alias-label-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.dl-destinations { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.dl-destination { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 7px; background: var(--dsw-alias-bg-layer-1); }
.dl-status { display: inline-flex; padding: 1px 6px; border-radius: 999px; font-size: 10.5px; font-weight: 600; white-space: nowrap; border: 1px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); }
.dl-status.is-exists { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent); color: var(--dsw-alias-state-success-primary); }
.dl-status.is-missing { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent); color: var(--dsw-alias-state-warn-primary); }
.dl-path-text { flex: 1; min-width: 160px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; line-height: 17px; overflow-wrap: anywhere; }
.dl-note { margin-top: 6px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; overflow-wrap: anywhere; }
.dl-destination .dl-note { margin-top: 0; }
.dl-file-row .dl-path-text { display: block; flex: none; margin-top: 8px; }
.dl-file-source { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 6px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.dl-link { appearance: none; display: inline-flex; align-items: center; border: 0; background: transparent; color: var(--dsw-alias-brand-primary); font: inherit; font-size: 11.5px; cursor: pointer; min-height: 24px; padding: 2px 4px; border-radius: 4px; }
.dl-link:hover { text-decoration: underline; }
.dl-link:active { background: var(--dsw-alias-bg-layer-2); }
.dl-empty { padding: 48px 24px; text-align: center; color: var(--dsw-alias-label-secondary); }
.dl-empty.is-small { padding: 24px 16px; font-size: 12.5px; }
.dl-empty-icon { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; margin: 0 auto 12px; color: var(--dsw-alias-brand-primary); }
.dl-empty h2 { margin: 0; color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 600; }
.dl-empty p { max-width: 360px; margin: 6px auto 0; font-size: 12.5px; line-height: 1.6; }
.dl-loading { padding: 40px; color: var(--dsw-alias-label-secondary); font-size: 13px; text-align: center; }
.dl-error { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 12px 0; padding: 12px 14px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); color: var(--dsw-alias-label-primary); font-size: 13px; }
.dl-search-results { display: flex; flex-direction: column; }
.dl-result { display: block; width: 100%; padding: 12px 16px; border: 0; border-bottom: 1px solid var(--dsw-alias-border-l1); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.dl-result:last-child { border-bottom: 0; }
.dl-result:hover { background: var(--dsw-alias-bg-layer-2); }
.dl-result-title { display: block; font-size: 12px; font-weight: 600; }
.dl-result .dl-time { display: block; margin-top: 2px; }
.dl-result-command { display: block; max-height: 120px; margin: 6px 0 0; overflow: auto; color: var(--dsw-alias-label-secondary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; line-height: 1.5; overflow-wrap: anywhere; white-space: pre-wrap; }
@container (max-width: 760px) {
  .dl-page { overflow: auto; }
  .dl-body { display: block; flex: none; }
  .dl-groups { max-height: 260px; margin-bottom: 14px; }
  .dl-detail { overflow: visible; }
}
@media (max-width: 640px) {
  .dl-page { padding: 20px 14px 0; }
  .dl-stats { gap: 8px; }
  .dl-stat { flex: 1; min-width: 0; }
  .dl-search { flex-basis: 100%; }
}
`;

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }));
      const t = ctx.locale.bind(NS);
      let openSession;
      try {
        const workspace = ctx.get('uiWorkspace', false);
        openSession = workspace?.openSession?.bind(workspace);
      } catch {
        openSession = undefined;
      }
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        inject: () => ({}),
      }, (props) => h(Panel, { t: props.t, openSession })));
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 27,
        label: () => t('sidebarLabel'),
        locale: NS,
      }, Icon));
    }

    return { inject: ['slots', 'locale'], apply };
  },
});
