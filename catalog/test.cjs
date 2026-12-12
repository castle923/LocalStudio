const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const catalog = require('./index.cjs');
const { localModules, root } = require('./library.cjs');
const lib = name => require(path.join(localModules, name));
const chrome = path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe');
const evidence = path.join(process.env.LOCALAPPDATA, 'LocalStudio', 'catalog-validation', randomUUID());

function children() {
  const command = [
    "Get-CimInstance Win32_Process -Filter 'ParentProcessId=" + process.pid + "'",
    "Where-Object { $_.Name -in 'chrome.exe','esbuild.exe' }",
    'Select-Object ProcessId,ParentProcessId,CreationDate,ExecutablePath',
    'ConvertTo-Json -AsArray -Compress',
  ].join(' | ').replace('ConvertTo-Json -AsArray', 'ConvertTo-Json');
  const output = execFileSync('powershell.exe', ['-NoProfile', '-Command', command], { encoding: 'utf8', windowsHide: true }).trim();
  const rows = JSON.parse(output || '[]');
  return Array.isArray(rows) ? rows : [rows];
}

async function main() {
  const entries = await catalog.list();
  assert.equal(new Set(entries.map(x => x.id)).size, entries.length);
  for (const k of ['design', 'template', 'skill', 'motion', 'video', 'guide']) assert.ok(entries.some(x => x.kind === k));
  const pick = (kind, title) => entries.find(x => x.kind === kind && x.name.toLowerCase() === title.toLowerCase());
  const base = { id: 'sample', title: '프로젝트 소개', body: '설명 전체', eyebrow: '검증', duration: 3, bg: '#222222', fg: '#ffffff', accent: '#ccccff', motion: 'rise', layout: 'split', media: '샘플.png',
    html: '<b>안전한 문구</b><script>window.injected=1</script><img src="https://example.invalid/test.png">' };
  const design = await catalog.apply(pick('design', 'Airbnb').id, base);
  assert.equal(design.bg, '#ffffff');
  assert.equal(design.fg, '#222222');
  assert.equal(design.accent, '#ff385c');
  assert.equal(design.title, base.title);
  const pulse = pick('motion', 'Attention Pulse');
  const first = await catalog.apply(pulse.id, design);
  assert.equal(first.catalogEffect.mode, 'keyframes');
  assert.ok(first.catalogEffect.frames.length >= 3);
  const template = await catalog.apply(pick('template', 'dashboard').id, base);
  assert.equal(template.catalogStage, 'chart');
  const second = { ...template, title: '성과', body: '시작: 15\n완료: 90', media: '', duration: 2 };
  const video = await catalog.apply(pick('video', 'Build Minimal').id, base);
  assert.equal(video.catalogStage, 'rule');
  assert.ok(video.catalogTemplate.slots.some(s => s.key === 'hero'));
  const guideItem = entries.find(x => x.kind === 'guide' && x.beats?.length > 1);
  const guide = await catalog.apply(guideItem.id, base);
  assert.ok(guide.catalogGuidance.beats.length > 1);
  assert.match((await catalog.describe(pulse.id)).document, /pulse/i);
  assert.ok((await catalog.search('대시보드', 'template')).some(x => x.id === pick('template', 'dashboard').id));
  const reference = entries.find(x => x.kind === 'motion' && !x.applies);
  const annotated = await catalog.apply(reference.id, base);
  assert.equal(annotated.motion, base.motion);
  assert.ok(annotated.catalogGuidance.text);

  await fs.mkdir(path.join(evidence, 'assets'), { recursive: true });
  console.log('owned evidence:', evidence);
  console.log('test pid:', process.pid, process.ppid, new Date(Date.now() - process.uptime() * 1000).toISOString(), process.execPath);
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTfoAAAAASUVORK5CYII=';
  await fs.writeFile(path.join(evidence, 'assets', first.media), Buffer.from(png, 'base64'));
  const model = { id: 'sample', name: '한글 로컬 내보내기', width: 640, height: 360, fps: 30, scenes: [first, second], audio: [], assets: [] };
  const out = format => path.join(evidence, '검증.' + (format === 'react' ? 'jsx' : format === 'skill' ? 'md' : format));
  const progress = {};
  const owned = [];
  for (const format of catalog.formats) {
    await catalog.publish(model, evidence, format, out(format), { progress(n) {
      (progress[format] ||= []).push(n);
      if (n === 75 && ['png', 'pdf'].includes(format)) owned.push(...children());
    } });
    assert.equal(progress[format].at(-1), 100);
    assert.ok((await fs.stat(out(format))).size > 100, format);
  }
  const PDF = lib('pdf-lib');
  const pdf = await PDF.PDFDocument.load(await fs.readFile(out('pdf')));
  assert.equal(pdf.getPageCount(), 2);
  const header = await fs.readFile(out('png'));
  assert.equal(header.readUInt32BE(16), 640);
  assert.equal(header.readUInt32BE(20), 360);
  const deck = await lib('jszip').loadAsync(await fs.readFile(out('pptx')));
  const xml = await deck.file('ppt/slides/slide1.xml').async('string');
  assert.match(xml, /프로젝트 소개/);
  assert.ok(Object.keys(deck.files).some(name => name.startsWith('ppt/media/image')));
  const jsx = await fs.readFile(out('react'), 'utf8');
  const esbuild = lib('esbuild');
  const compiled = await esbuild.transform(jsx, { loader: 'jsx' });
  owned.push(...children());
  await esbuild.stop();
  assert.match(compiled.code, /LocalStudioComposition/);
  const json = JSON.parse(await fs.readFile(out('json'), 'utf8'));
  assert.equal(json.scenes[0].catalogEffect.id, 'attention-pulse');
  assert.match(await fs.readFile(out('css'), 'utf8'), /@keyframes ls-recipe-1/);
  assert.match(await fs.readFile(out('skill'), 'utf8'), /Airbnb/);
  const animationData = JSON.parse(await fs.readFile(out('lottie'), 'utf8'));
  assert.equal(animationData.op, 150);
  assert.equal(animationData.layers.filter(x => x.ty === 1).length, 2);

  const { chromium } = lib('playwright');
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    owned.push(...children());
    const page = await browser.newPage({ viewport: { width: 800, height: 640 }, serviceWorkers: 'block' });
    const external = [];
    await page.route('**/*', route => { external.push(route.request().url()); return route.abort(); });
    await page.setContent(await fs.readFile(out('html'), 'utf8'));
    await page.evaluate(() => window.localStudioReady);
    assert.equal(await page.getByText('프로젝트 소개', { exact: true }).count(), 1);
    assert.equal(await page.getByText('안전한 문구', { exact: true }).count(), 2);
    assert.equal(await page.evaluate(() => window.injected), undefined);
    assert.equal(await page.locator('.ls-catalog-bar').count(), 2);
    const frames = await page.evaluate(async scene => {
      const root = document.createElement('div');
      document.body.appendChild(root);
      const colors = [];
      for (const seconds of [0, .5]) {
        await window.StudioScene.draw(root, { ...scene, media: '' }, seconds, () => '', 640, 360);
        const pulse = root.querySelector('.ls-catalog-effect');
        colors.push(pulse.getAnimations()[0].currentTime);
      }
      root.remove();
      return colors;
    }, first);
    assert.ok(frames[1] > frames[0]);
    await page.locator('#play').click();
    await page.waitForFunction(() => document.body.classList.contains('is-playing'));
    await page.locator('#play').click();
    await page.locator('#next').click();
    assert.equal(await page.locator('#counter').textContent(), '2 / 2');
    assert.deepEqual(external, []);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const noMotion = await page.evaluate(async scene => {
      const root = document.createElement('div');
      document.body.appendChild(root);
      await window.StudioScene.draw(root, { ...scene, media: '' }, .5, () => '', 640, 360);
      const animations = root.getAnimations({ subtree: true }).length;
      root.remove();
      return animations;
    }, first);
    assert.equal(noMotion, 0);
    const lottie = await browser.newPage();
    await lottie.route('**/*', route => route.abort());
    await lottie.setContent('<main style="width:640px;height:360px" id="frame"></main>');
    await lottie.addScriptTag({ path: path.join(root, 'motion-anything', 'recipes', 'lottie', '_runtime', 'lottie.min.js') });
    await lottie.evaluate(data => {
      window.animation = window.lottie.loadAnimation({ container: document.querySelector('#frame'), renderer: 'svg', autoplay: false, loop: false, animationData: data });
      window.animation.goToAndStop(100, true);
    }, animationData);
    await lottie.waitForFunction(() => document.querySelector('#frame svg'));
    assert.equal(await lottie.getByText('성과', { exact: true }).count(), 1);
  } finally {
    await browser.close();
  }
  const bad = { ...model, scenes: [{ ...first, media: '../외부.png' }] };
  await assert.rejects(catalog.publish(bad, evidence, 'html', path.join(evidence, 'unsafe.html')), /형식 또는 경로/);
  const signal = AbortSignal.abort();
  await assert.rejects(catalog.publish(model, evidence, 'pdf', path.join(evidence, 'failed.pdf'), { signal }), /abort/i);
  assert.ok(!(await fs.readdir(evidence)).some(f => f.endsWith('.partial') || ['unsafe.html', 'failed.pdf'].includes(f)));
  console.log('exited browser/build children:', JSON.stringify(owned));
  const alive = children();
  assert.ok(!owned.some(x => alive.some(y => y.ProcessId === x.ProcessId && y.CreationDate === x.CreationDate)));
  console.log('catalog passed · ' + entries.length + ' records · ' + catalog.formats.length + ' export formats');
}
main().catch(err => { console.error(err); process.exitCode = 1; });
