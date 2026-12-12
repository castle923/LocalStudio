'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const base = path.join(process.env.LOCALAPPDATA, 'LocalStudio', 'public-checks');
const width = 480, height = 432;
const orbit = 'motion:motion-anything:recipes:slides:fx-orbit-ring:recipe.motion.yaml';
const bounce = 'motion:motion-anything:recipes:css:anim-bounce:recipe.motion.yaml';
const digest = data => createHash('sha256').update(data).digest('hex');

async function main() {
  await fs.mkdir(base, { recursive: true });
  const scratch = await fs.mkdtemp(path.join(base, 'recipe-playback-'));
  process.env.LOCALSTUDIO_DATA = scratch;
  const { studio, tools, dir } = require('../core/paths.cjs');
  const { chromium } = require(path.join(studio, 'open-design', 'node_modules', '.pnpm', 'node_modules', 'playwright'));
  const server = require('../server.cjs');
  const project = require('../core/project.cjs');
  const recipe = require('../core/recipes.cjs').recipe;
  const { webHtml } = require('../catalog/web.cjs');
  const { pathToFileURL } = require('node:url');
  const resources = [];
  const outside = [];
  let browser;
  const chrome = path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe');
  const makeScene = (nativeRecipe, duration = 3) => project.scene({ title: '모션 검증', nativeRecipe, duration });
  try {
    const baseUrl = await server.start();
    const p = project.save({ ...project.load(project.list()[0].id), width, height, fps: 12, audio: [], scenes: [makeScene(orbit)] });
    const spec = await recipe(orbit);
    assert.match(spec.csp, /^sandbox allow-scripts; default-src 'none'; script-src 'sha256-/);
    for (const flag of ["connect-src 'none'", "object-src 'none'", "form-action 'none'", "frame-ancestors 'self'"]) assert.ok(spec.csp.includes(flag));
    assert.ok(!spec.csp.includes('allow-same-origin'));

    browser = await chromium.launch({ executablePath: chrome, args: ['--disable-background-networking', '--disable-sync', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(baseUrl + '/') || url === pathToFileURL(path.join(scratch, 'offline.html')).href || /^(?:about|data|blob):/.test(url)) return route.continue();
      outside.push(new URL(url).hostname);
      return route.abort();
    });
    await page.goto(baseUrl + '/');
    await page.locator('#home [data-mode=video]').first().click();
    await page.frameLocator('#preview iframe').locator('canvas').waitFor({timeout:10000});
    await page.waitForFunction(() => !drawing && !again);
    const preview = async () => digest(await page.locator('#preview').screenshot());
    const previewBefore = await preview();
    await page.evaluate(() => window.StudioScene.draw(document.querySelector('#preview'),
      {nativeRecipe:'motion:motion-anything:recipes:slides:fx-orbit-ring:recipe.motion.yaml'}, .3, () => '', 480,432));
    assert.notEqual(await preview(), previewBefore, 'editor preview should follow the same Orbit Ring clock');
    await page.goto(baseUrl + '/render.html?id=' + p.id);
    const draw = (scene, time) => page.evaluate(([value, sec]) => window.drawFrame(value, sec), [{ ...p, scenes: [scene] }, time]);
    await draw(makeScene(orbit), .25);
    const child = page.frameLocator('iframe');
    const canvas = child.locator('canvas');
    const detected = await canvas.count();
    console.log('reduced-motion preference', await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), 'Orbit Ring canvas', detected);
    assert.equal(detected, 1, '명시적으로 선택한 Orbit Ring 장면에 실제 canvas가 필요합니다.');
    assert.equal(await child.locator('button.replay').isVisible(), false, 'timeline contains only the artwork');
    const image = async () => digest(await page.locator('#frame').screenshot());
    const canvasImage = async () => digest(await canvas.evaluate(c=>c.toDataURL()));
    const early = await canvasImage();
    await draw(makeScene(orbit), .95);
    assert.notEqual(await canvasImage(), early, 'Orbit Ring should change pixels as time advances');
    await draw(makeScene(orbit), .25);
    assert.equal(await canvasImage(), early, 'seeking backwards should return to the same canvas pixels');
    await draw(makeScene(orbit), .25);
    assert.equal(await canvasImage(), early, 'same time should not mutate the frame');
    assert.equal(await child.locator('html').evaluate(() => Boolean(window.frameElement)), false, 'sandbox retains opaque origin');

    const css = makeScene(bounce, 5);
    await draw(css, .18);
    const cssEarly = await image();
    const cssState = () => child.locator('#el').evaluate(el=>({transform:getComputedStyle(el).transform,t:el.getAnimations()[0]?.currentTime}));
    const initialCss=await cssState();
    await draw(css, .37);
    assert.notEqual(await image(), cssEarly, 'CSS keyframes should remain visible with host reduced-motion enabled');
    const bounced=await cssState();
    await draw(css, 2.77);
    assert.deepEqual(await cssState(), bounced, 'recipe replay interval should be measured against authored time');
    await draw(css, .18);
    assert.deepEqual(await cssState(), initialCss, 'CSS backwards seek should reset the animation position and timer state');

    const chosen = { ...p, scenes: [makeScene(orbit)] };
    if (!process.argv.includes('--short')) {
      const mp4 = path.join(scratch, 'motion.mp4');
      await require('../render/index.cjs').publish({ ...p, scenes: [makeScene(orbit, 1)] }, dir(p.id), 'mp4', mp4, { baseUrl, projectId: p.id, resource: row => resources.push(row) });
      const rgb = file => execFileSync(path.join(tools, 'bin', 'ffmpeg.exe'), ['-v','error','-i',file,'-an','-vf','scale=48:44','-f','rawvideo','-pix_fmt','rgb24','-'], { windowsHide: true });
      const bytes = rgb(mp4);
      const frame = 48 * 44 * 3;
      assert.equal(bytes.length / frame, 12);
      assert.notEqual(digest(bytes.subarray(0, frame)), digest(bytes.subarray(frame * 6, frame * 7)), 'MP4 should retain frame differences');
      await draw(makeScene(orbit), .5);
      const expected = path.join(scratch, 'preview-t0.5.png');
      await page.locator('#frame').screenshot({path:expected});
      const ref=rgb(expected);
      const distance = i => ref.reduce((sum,v,j)=>sum+Math.abs(v-bytes[i*frame+j]),0)/frame;
      assert.ok(distance(6)<distance(0), 'MP4 frame at .5 s should resemble preview at .5 s more than preview compared against start');
      console.log('MP4 12 frames, changing pixels, .5 s similarity',distance(6),distance(0));
      const png = await require('../core/snapshot.cjs').snapshot(chosen, {}, 'png', { dir: scratch, resource: row => resources.push(row) });
      assert.equal(png.readUInt32BE(16), width);
      assert.equal(png.readUInt32BE(20), height);
      await fs.writeFile(path.join(scratch, 'still.png'), png);
    }
    const html = path.join(scratch, 'offline.html');
    await fs.writeFile(html, await webHtml(chosen, {}));
    await page.goto(pathToFileURL(html).href);
    await page.evaluate(() => window.localStudioReady);
    assert.equal(await page.frameLocator('iframe').locator('canvas').count(), 1);
    await page.locator('#play').click();
    await page.waitForFunction(() => document.body.classList.contains('is-playing'));
    await page.waitForTimeout(150);
    const before = digest(await page.locator('.page').screenshot());
    await page.waitForTimeout(320);
    const after = digest(await page.locator('.page').screenshot());
    assert.notEqual(after, before);
    await page.locator('#play').click();

    assert.deepEqual(outside, []);
    console.log('PASS canvas · CSS · backwards/duplicate seek · standalone · MP4 · no external requests');
  } finally {
    if (browser) await browser.close();
    await server.close();
    await fs.writeFile(path.join(scratch, 'test-resources.json'), JSON.stringify({ pid: process.pid, start: Date.now() - process.uptime() * 1000, executable: process.execPath, resources }, null, 2));
    console.log('evidence:', scratch);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
