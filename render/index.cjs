'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');

const formats = ['mp4', 'gif'];
const base = path.join(process.env.USERPROFILE || '', '.codex', 'tooling');
const ffmpeg = path.join(base, 'bin', 'ffmpeg.exe');
const puppeteerPath = path.join(base, 'design-studio', 'openmotion', 'node_modules', 'puppeteer-core');
const chrome = path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe');

function number(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function stopIfAborted(signal) {
  if (signal && signal.aborted) throw Object.assign(new Error('내보내기가 취소되었습니다.'), { name: 'AbortError' });
}
function fileFor(projectDir, file) {
  if (typeof file !== 'string' || !file || file === '.' || file === '..' || /[\\/:\0]/.test(file)) throw new Error('안전하지 않은 파일 이름입니다.');
  const dir = path.resolve(projectDir, 'assets');
  const result = path.resolve(dir, file);
  if (path.dirname(result) !== dir) throw new Error('에셋 경로가 올바르지 않습니다.');
  if (fs.lstatSync(dir).isSymbolicLink()) throw new Error('에셋 폴더의 연결 경로는 사용할 수 없습니다.');
  const stat = fs.lstatSync(result);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('에셋은 일반 파일이어야 합니다.');
  return result;
}
function validate(project, projectDir, format, ctx) {
  if (!formats.includes(format)) throw new Error('지원하지 않는 영상 형식입니다.');
  if (!project || !Array.isArray(project.scenes) || !project.scenes.length) throw new Error('장면이 없습니다.');
  const width = number(project.width, 1920), height = number(project.height, 1080), fps = number(project.fps, 30);
  if (![width, height, fps].every(Number.isInteger) || width < 2 || height < 2 || width > 8192 || height > 8192 || fps < 1 || fps > 120 || width % 2 || height % 2) throw new Error('영상 크기는 짝수, 프레임은 1~120이어야 합니다.');
  let duration = 0;
  for (const scene of project.scenes) {
    const seconds = number(scene.duration, 0);
    if (seconds <= 0) throw new Error('장면 길이는 0보다 커야 합니다.');
    duration += seconds;
    const media = typeof scene.media === 'string' ? scene.media : scene.media && scene.media.file;
    if (media) fileFor(projectDir, media);
  }
  const parsed = new URL(ctx.baseUrl);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) || parsed.protocol !== 'http:' || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error('렌더 주소는 루프백 HTTP여야 합니다.');
  if (!fs.existsSync(ffmpeg) || !fs.existsSync(chrome) || !fs.existsSync(puppeteerPath)) throw new Error('로컬 FFmpeg, Chrome 또는 Puppeteer를 찾지 못했습니다.');
  return { width, height, fps, duration };
}

async function publish(project, projectDir, format, outPath, ctx) {
  ctx = ctx || {};
  stopIfAborted(ctx.signal);
  const { width, height, fps, duration } = validate(project, projectDir, format, ctx);
  const audio = format === 'mp4' && Array.isArray(project.audio) ? project.audio.filter(item => item && item.file) : [];
  const tracks = audio.map(item => ({ file: fileFor(projectDir, item.file), start: Math.max(0, number(item.start, 0)),
    offset: Math.max(0, number(item.offset, 0)), duration: Math.max(0, number(item.duration, 0)), volume: Math.max(0, Math.min(4, number(item.volume, 1))) }));
  if (fs.existsSync(outPath)) throw new Error('출력 파일이 이미 존재합니다. 다른 이름을 선택하세요.');
  const parent = path.dirname(path.resolve(outPath));
  const temporary = path.join(parent, '.' + path.basename(outPath) + '.' + process.pid + '.' + Date.now() + '.part.' + format);
  const frames = Math.max(1, Math.round(duration * fps));
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'png', '-i', 'pipe:0'];
  for (const track of tracks) {
    if (track.offset) args.push('-ss', String(track.offset));
    if (track.duration) args.push('-t', String(track.duration));
    args.push('-i', track.file);
  }
  if (tracks.length) {
    const filters = tracks.map((track, i) => '[' + (i + 1) + ':a]volume=' + track.volume + ',adelay=' + Math.round(track.start * 1000) + ':all=1[a' + i + ']');
    filters.push(tracks.map((_, i) => '[a' + i + ']').join('') + 'amix=inputs=' + tracks.length + ':duration=longest:normalize=0,apad[mix]');
    args.push('-filter_complex', filters.join(';'), '-map', '0:v:0', '-map', '[mix]', '-c:a', 'aac', '-b:a', '192k');
  }
  if (format === 'mp4') args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '18', '-movflags', '+faststart');
  else args.push('-vf', 'fps=' + fps, '-loop', '0');
  args.push('-frames:v', String(frames), '-t', String(frames / fps), temporary);

  let browser, encoder, encoderDone, stderr = '', completed = false;
  const resource = (kind, pid, status, executable) => {
    if (typeof ctx.resource === 'function') ctx.resource({ kind, pid, status, executable, parent: process.pid, time: new Date().toISOString() });
  };
  try {
    const puppeteer = require(puppeteerPath);
    browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--disable-background-networking', '--disable-sync', '--disable-extensions'] });
    resource('browser', browser.process().pid, 'started', chrome);
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    const baseUrl = ctx.baseUrl.replace(/\/$/, '');
    page.on('request', request => {
      const url = request.url();
      if (url === baseUrl || url.startsWith(baseUrl + '/') || url.startsWith('data:') || url.startsWith('blob:')) request.continue().catch(() => {});
      else request.abort().catch(() => {});
    });
    await page.goto(baseUrl + '/render.html?id=' + encodeURIComponent(ctx.projectId || project.id), { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => typeof window.drawFrame === 'function', { timeout: 15000 });
    stopIfAborted(ctx.signal);
    encoder = spawn(ffmpeg, args, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
    resource('encoder', encoder.pid, 'started', ffmpeg);
    encoder.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-6000); });
    encoder.stdin.on('error', () => {});
    encoderDone = new Promise((resolve, reject) => {
      encoder.once('error', reject);
      encoder.once('close', code => {
        resource('encoder', encoder.pid, 'closed', ffmpeg);
        code === 0 ? resolve() : reject(new Error('FFmpeg 실패: ' + (stderr || code)));
      });
    });
    encoderDone.catch(() => {});
    for (let frame = 0; frame < frames; frame++) {
      stopIfAborted(ctx.signal);
      await page.evaluate(async (value, seconds) => window.drawFrame(value, seconds), project, frame / fps);
      const png = await page.screenshot({ type: 'png', captureBeyondViewport: false });
      if (!encoder.stdin.write(png)) await Promise.race([once(encoder.stdin, 'drain'), encoderDone.then(() => { throw new Error('인코더가 일찍 종료되었습니다.'); })]);
      if (typeof ctx.progress === 'function' && (frame % Math.max(1, Math.round(fps)) === 0 || frame === frames - 1)) ctx.progress(Math.round((frame + 1) / frames * 95), '장면 렌더링 중');
    }
    encoder.stdin.end();
    await encoderDone;
    stopIfAborted(ctx.signal);
    if (fs.existsSync(outPath)) throw new Error('렌더 중 같은 이름의 파일이 만들어졌습니다.');
    await fs.promises.rename(temporary, outPath);
    completed = true;
    if (typeof ctx.progress === 'function') ctx.progress(100, '내보내기 완료');
  } finally {
    if (encoder && encoder.exitCode === null) {
      encoder.stdin.end();
      if (encoderDone) await encoderDone.catch(() => {});
    }
    if (browser) {
      const pid = browser.process().pid;
      await browser.close();
      resource('browser', pid, 'closed', chrome);
    }
    if (!completed && typeof ctx.progress === 'function') ctx.progress(0, '내보내기 중단. 부분 파일은 보존됩니다.');
  }
}
module.exports = { formats, publish };
