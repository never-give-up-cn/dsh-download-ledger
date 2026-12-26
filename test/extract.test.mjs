import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { extractDownloads, countFiles } from '../lib/extract.js';

const cwd = 'E:\\IdeaProjects\\REA';

test('curl with explicit output and URL', () => {
  const found = extractDownloads('curl.exe -L --retry 3 -o "E:\\tools\\apktool.jar" "https://github.com/iBotPeaches/Apktool/releases/download/v3.0.3/apktool_3.0.3.jar"', { cwd });
  assert.equal(found.length, 1);
  assert.equal(found[0].kind, 'curl');
  assert.equal(found[0].files[0].path, 'E:\\tools\\apktool.jar');
  assert.equal(found[0].urls[0], 'https://github.com/iBotPeaches/Apktool/releases/download/v3.0.3/apktool_3.0.3.jar');
});

test('PowerShell variables in destination path', () => {
  const command = [
    '$tools = "E:\\IdeaProjects\\REA\\apk-adremove\\tools"',
    'Invoke-WebRequest -Uri $url -OutFile "$tools\\jadx.zip" -TimeoutSec 300',
  ].join('\n');
  const found = extractDownloads(command, { cwd });
  assert.equal(found.length, 1);
  assert.equal(found[0].kind, 'powershell');
  assert.equal(found[0].files[0].path, 'E:\\IdeaProjects\\REA\\apk-adremove\\tools\\jadx.zip');
  assert.equal(found[0].files[0].resolved, true);
  assert.match(found[0].note, /下载链接来自变量/);
});

test('relative -o resolves against cwd', () => {
  const found = extractDownloads('curl -L -o downloads/app.zip https://example.com/app.zip', { cwd });
  assert.equal(found[0].files[0].path, path.resolve(cwd, 'downloads/app.zip'));
  assert.equal(found[0].files[0].resolved, true);
});

test('curl -O derives filename from URL', () => {
  const found = extractDownloads('curl -O https://example.com/files/archive.tar.gz?token=1', { cwd });
  assert.equal(found[0].files[0].path, path.resolve(cwd, 'archive.tar.gz'));
  assert.match(found[0].files[0].note, /推断/);
});

test('wget -P derives directory plus URL filename', () => {
  const found = extractDownloads('wget -P ./dl https://example.com/setup.exe', { cwd });
  assert.equal(found[0].files[0].path, path.resolve(cwd, 'dl\\setup.exe'));
});

test('aria2c -d -o', () => {
  const found = extractDownloads('aria2c -d D:\\downloads -o model.bin https://example.com/model.bin', { cwd });
  assert.equal(found[0].kind, 'aria2');
  assert.equal(found[0].files[0].path, 'D:\\downloads\\model.bin');
});

test('git clone target directory', () => {
  const found = extractDownloads('git clone https://github.com/org/repo.git ./repo', { cwd });
  assert.equal(found[0].kind, 'git-clone');
  assert.equal(found[0].files[0].path, path.resolve(cwd, './repo'));
});

test('stdout sinks are ignored', () => {
  const found = extractDownloads('curl.exe -s -o NUL -w "%{http_code}" https://example.com/check', { cwd });
  assert.equal(found.length, 1);
  assert.equal(found[0].files.length, 0);
});

test('plain API probes are not mistaken for downloads', () => {
  const commands = [
    '$r = Invoke-WebRequest -Uri "https://api.github.com" -UseBasicParsing; $r.Content',
    'curl.exe -s -i -X POST https://api.example.com/v1/messages -d \'{}\'',
    'Get-Command curl',
  ];
  for (const command of commands) assert.deepEqual(extractDownloads(command, { cwd }), []);
});

test('multiple downloads in one script', () => {
  const command = [
    'curl -o a.zip https://example.com/a.zip',
    'wget -O b.zip https://example.com/b.zip',
  ].join('\n');
  const found = extractDownloads(command, { cwd });
  assert.equal(found.length, 2);
  assert.equal(countFiles(found), 2);
});

test('unresolved PowerShell variable path stays raw', () => {
  const found = extractDownloads('Invoke-WebRequest -Uri $u -OutFile "$target\\file.zip"', { cwd });
  assert.equal(found[0].files[0].resolved, false);
  assert.equal(found[0].files[0].path, '$target\\file.zip');
});

test('Expand-Archive records extraction destination', () => {
  const found = extractDownloads('Expand-Archive -Path "E:\\dl\\tool.zip" -DestinationPath "E:\\tools\\app" -Force', { cwd });
  assert.equal(found.length, 1);
  assert.equal(found[0].category, 'extract');
  assert.equal(found[0].files[0].path, 'E:\\tools\\app');
  assert.match(found[0].note, /E:\\dl\\tool.zip/);
});

test('tar extraction with -C', () => {
  const found = extractDownloads('tar -xf "E:\\dl\\app.tar.gz" -C "E:\\tools\\app"', { cwd });
  assert.equal(found[0].kind, 'tar-extract');
  assert.equal(found[0].category, 'extract');
  assert.equal(found[0].files[0].path, 'E:\\tools\\app');
});

test('7z extraction with quoted -o', () => {
  const found = extractDownloads('$dest = "E:\\VMs"\n& "C:\\Program Files\\7-Zip\\7z.exe" x "E:\\迅雷下载\\kali.7z" "-o$dest" -y', { cwd });
  assert.equal(found.length, 1);
  assert.equal(found[0].category, 'extract');
  assert.equal(found[0].files[0].path, 'E:\\VMs');
});

test('npm install infers node_modules', () => {
  const found = extractDownloads('npm install playwright-core@1.55.0 --no-audit', { cwd });
  assert.equal(found[0].category, 'install');
  assert.equal(found[0].files[0].path, path.resolve(cwd, 'node_modules'));
});

test('pip install with --target', () => {
  const found = extractDownloads('pip install --target D:\\pylibs requests', { cwd });
  assert.equal(found[0].kind, 'pip-install');
  assert.equal(found[0].category, 'install');
  assert.equal(found[0].files[0].path, 'D:\\pylibs');
});

test('winget install recorded without local file', () => {
  const found = extractDownloads('winget install --id 9PLM9XGG6VKS --source msstore', { cwd });
  assert.equal(found[0].category, 'install');
  assert.equal(found[0].files.length, 0);
});

test('plain npm scripts are not treated as installs', () => {
  assert.deepEqual(extractDownloads('npm run build', { cwd }), []);
});
