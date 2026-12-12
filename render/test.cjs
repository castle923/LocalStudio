'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { publish } = require('./index.cjs');
const bin = path.join(process.env.USERPROFILE, '.codex', 'tooling', 'bin');
const puppeteer = require(path.join(process.env.USERPROFILE, '.codex', 'tooling', 'design-studio', 'openmotion', 'node_modules', 'puppeteer-core'));
const temp = path.join(process.env.LOCALAPPDATA, 'LocalStudio', 'render-tests', String(Date.now()));
const assets = path.join(temp, 'assets');
fs.mkdirSync(assets, { recursive: true });
const tone = path.join(assets, 'tone.wav');
const generate = spawnSync(path.join(bin, 'ffmpeg.exe'), ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=660:duration=0.8', '-y', tone], { encoding: 'utf8', windowsHide: true });
assert.equal(generate.status, 0, generate.stderr);
const video = spawnSync(path.join(bin, 'ffmpeg.exe'), ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=160x90:r=10:d=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-y', path.join(assets, 'video.mp4')], { encoding: 'utf8', windowsHide: true });
assert.equal(video.status, 0, video.stderr);

const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body,#root{margin:0;width:100%;height:100%;overflow:hidden}</style></head><body><div id="root"></div><script src="/render/scene.js"></script><script>
window.drawFrame=async function(project,seconds){let elapsed=0,scene=project.scenes[project.scenes.length-1],local=0;for(const s of project.scenes){if(seconds<elapsed+s.duration){scene=s;local=seconds-elapsed;break}elapsed+=s.duration}return window.StudioScene.draw(document.getElementById('root'),scene,local,f=>'/assets/'+encodeURIComponent(f),project.width,project.height)}
</script></body></html>`;
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/render.html')) { res.setHeader('content-type', 'text/html'); return res.end(html); }
  if (req.url === '/render/scene.js') { res.setHeader('content-type', 'text/javascript'); return fs.createReadStream(path.join(__dirname, 'scene.js')).pipe(res); }
  if (req.url.startsWith('/assets/')) {
    const file = decodeURIComponent(req.url.slice('/assets/'.length));
    if (path.basename(file) !== file) { res.statusCode = 403; return res.end(); }
    const full = path.join(assets, file);
    if (!fs.existsSync(full)) { res.statusCode = 404; return res.end(); }
    if (file.endsWith('.mp4')) {
      res.setHeader('Content-Type', 'video/mp4');
      const size = fs.statSync(full).size;
      const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (match) {
        const start = Number(match[1]), end = match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
        res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
        return fs.createReadStream(full, { start, end }).pipe(res);
      }
    }
    return fs.createReadStream(full).pipe(res);
  }
  res.statusCode = 404; res.end();
});

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  const project = { id: 'selftest', name: '한글 테스트', width: 320, height: 180, fps: 10,
    scenes: [{ title: '안녕하세요', body: '한국어 장면', caption: '첫 자막', bg: '#123456', fg: '#ffffff', layout: 'center', motion: 'rise', duration: .5,
      html: '<strong>안전한 HTML</strong><script>window.injected=true</script><img src="http://example.invalid/x">' },
      { title: '두 번째', caption: '다음 자막', bg: '#71203b', fg: '#ffffff', motion: 'fade', duration: .5, media: 'video.mp4' }],
    audio: [{ file: 'tone.wav', start: .1, volume: .7 }] };
  const resources = [];
  const context = { baseUrl: 'http://127.0.0.1:' + port, projectId: project.id, progress: () => {}, resource: entry => resources.push(entry) };
  function probe(file) {
    const result = spawnSync(path.join(bin, 'ffprobe.exe'), ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8', windowsHide: true });
    assert.equal(result.status, 0, result.stderr); return JSON.parse(result.stdout);
  }
  try {
    console.log('test-server', JSON.stringify({ pid: process.pid, parent: process.ppid, node: process.execPath, started: new Date().toISOString(), port, temp }));
    const browser = await puppeteer.launch({ executablePath: path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'), headless: true });
    const testBrowserPid = browser.process().pid;
    console.log('test-browser', JSON.stringify({ pid: testBrowserPid, parent: process.pid, executable: path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'), started: new Date().toISOString() }));
    try {
      const page = await browser.newPage();
      const external = [];
      await page.setRequestInterception(true);
      page.on('request', request => {
        if (request.url().startsWith(context.baseUrl + '/')) request.continue().catch(() => {});
        else { external.push(request.url()); request.abort().catch(() => {}); }
      });
      await page.goto(context.baseUrl + '/render.html?id=selftest');
      const results = await page.evaluate(async p => {
        const root = document.getElementById('root');
        window.effectCount = 0; window.StudioEffects = { apply() { window.effectCount++; } };
        await window.StudioScene.draw(root, { ...p.scenes[0], keyframes: [{ time: 0, x: 0 }, { time: 1, x: 10 }], captions: [{ start: .2, end: .8, text: '동기 자막' }] }, .5, f => '/assets/' + f, 320, 180);
        const state = { title: root.querySelector('h1').textContent, caption: root.querySelector('.ls-caption').textContent,
          transform: root.querySelector('.ls-content').style.transform, script: !!root.querySelector('script'), image: !!root.querySelector('img'), injected: !!window.injected, effects: window.effectCount };
        await window.StudioScene.draw(root, { title: 'video', media: 'video.mp4', duration: 2 }, 1, f => '/assets/' + f, 320, 180);
        state.videoTime = root.querySelector('video').currentTime;
        return state;
      }, project);
      assert.equal(results.title, '안녕하세요');
      assert.equal(results.caption, '동기 자막');
      assert.match(results.transform, /translate\(40px/);
      assert.equal(results.script, false); assert.equal(results.image, false); assert.equal(results.injected, false); assert.equal(results.effects, 1);
      assert.ok(Math.abs(results.videoTime - 1) < .05);
      assert.deepEqual(external, []);
    } finally { await browser.close(); console.log('test-browser-closed', testBrowserPid); }
    const mp4 = path.join(temp, '영상.mp4');
    await publish(project, temp, 'mp4', mp4, context);
    const details = probe(mp4);
    assert.equal(details.streams.find(s => s.codec_type === 'video').nb_frames, '10');
    assert.ok(details.streams.some(s => s.codec_type === 'audio'));
    assert.ok(Math.abs(Number(details.format.duration) - 1) <= .1);
    const gif = path.join(temp, '모션.gif');
    await publish(project, temp, 'gif', gif, context);
    assert.equal(probe(gif).streams[0].codec_name, 'gif');
    const fullhd = path.join(temp, '풀HD.mp4');
    await publish({ ...project, width: 1920, height: 1080, fps: 2, scenes: [{ ...project.scenes[0], duration: .5 }], audio: [] }, temp, 'mp4', fullhd, context);
    const fullhdStream = probe(fullhd).streams.find(s => s.codec_type === 'video');
    assert.equal(fullhdStream.width, 1920); assert.equal(fullhdStream.height, 1080);
    const cancelled = new AbortController(); cancelled.abort();
    await assert.rejects(() => publish(project, temp, 'mp4', path.join(temp, 'cancel.mp4'), { ...context, signal: cancelled.signal }), { name: 'AbortError' });
    const runningCancel = new AbortController();
    await assert.rejects(() => publish(project, temp, 'mp4', path.join(temp, 'cancel-running.mp4'), { ...context, signal: runningCancel.signal, progress: percent => { if (percent > 0) runningCancel.abort(); } }), { name: 'AbortError' });
    assert.equal(fs.existsSync(path.join(temp, 'cancel-running.mp4')), false);
    await assert.rejects(() => publish({ ...project, audio: [{ file: '../bad.wav' }] }, temp, 'mp4', path.join(temp, 'bad.mp4'), context), /안전하지/);
    await assert.rejects(() => publish(project, temp, 'mp4', mp4, context), /이미 존재/);
    const decoded = spawnSync(path.join(bin, 'ffmpeg.exe'), ['-v', 'error', '-i', mp4, '-f', 'null', '-'], { encoding: 'utf8', windowsHide: true });
    assert.equal(decoded.status, 0, decoded.stderr);
    const hashes = spawnSync(path.join(bin, 'ffmpeg.exe'), ['-v', 'error', '-i', mp4, '-map', '0:v:0', '-f', 'framemd5', '-'], { encoding: 'utf8', windowsHide: true });
    assert.equal(hashes.status, 0, hashes.stderr);
    assert.ok(new Set(hashes.stdout.split('\n').filter(line => line && !line.startsWith('#')).map(line => line.split(',').pop().trim())).size > 1);
    console.log(JSON.stringify({ result: 'PASS', mp4: details.format.duration, frames: 10, audio: true, gif: true, fullhd: true, cancelled: true, traversal: true, overwrite: true, decoded: true, temp, resources }));
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { server.close(); }
});
