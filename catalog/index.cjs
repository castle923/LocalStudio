const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const library = require('./library.cjs');
const { webHtml, browserSnapshot, reactExport } = require('./web.cjs');
const { deck, cssExport, lottieExport, skillExport } = require('./formats.cjs');

const formats = ['html', 'pptx', 'pdf', 'png', 'css', 'react', 'json', 'lottie', 'skill'];
const assetTypes = new Map([
  ['.png', 'image/png'], ['.apng', 'image/apng'], ['.jpeg', 'image/jpeg'], ['.jpg', 'image/jpeg'], ['.webp', 'image/webp'],
  ['.gif', 'image/gif'], ['.svg', 'image/svg+xml'], ['.mp4', 'video/mp4'], ['.webm', 'video/webm'], ['.mov', 'video/quicktime'],
  ['.m4v', 'video/mp4'], ['.wav', 'audio/wav'], ['.mp3', 'audio/mpeg'], ['.ogg', 'audio/ogg'], ['.m4a', 'audio/mp4'],
]);
const dimension = (v, fallback) => Number.isInteger(v) ? Math.max(16, Math.min(4096, v)) : fallback;

function safeAssetName(file) {
  return typeof file === 'string' && file.length > 0 && file.length <= 245 && path.basename(file) === file
    && !/[\\/:\x00-\x1f]/.test(file) && !['.', '..'].includes(file) && assetTypes.has(path.extname(file).toLowerCase());
}
async function embedAssets(project, projectDir, format, ctx) {
  const scenes = format === 'png' ? project.scenes.slice(0, 1) : project.scenes;
  const media = scenes.map(s => typeof s.media === 'string' ? s.media : s.media?.file);
  const audio = format === 'html' || format === 'react' ? (project.audio || []).map(a => a.file) : [];
  const names = [...new Set([...media, ...audio,...project.scenes.map(s=>s.brandLogo),...project.scenes.flatMap(s=>(s.layers||[]).map(l=>l.file))].filter(Boolean))];
  if (!names.length) return {};
  const assetsRoot = await fs.realpath(path.join(projectDir, 'assets'));
  const projectRoot = await fs.realpath(projectDir);
  if (path.relative(projectRoot, assetsRoot) !== 'assets') throw new Error('프로젝트 자산 폴더 경로가 안전하지 않습니다.');
  let bytes = 0;
  const entries = [];
  for (const file of names) {
    ctx?.signal?.throwIfAborted();
    if (!safeAssetName(file)) throw new Error('지원하지 않는 프로젝트 자산 형식 또는 경로입니다.');
    const mime = assetTypes.get(path.extname(file).toLowerCase());
    if (format === 'pptx' && !['image/png', 'image/jpeg', 'image/gif'].includes(mime)) continue;
    const resolved = await fs.realpath(path.join(assetsRoot, file));
    if (path.relative(assetsRoot, resolved) !== file) throw new Error('프로젝트 밖의 자산을 내보낼 수 없습니다.');
    const info = await fs.stat(resolved);
    bytes += info.size;
    if (!info.isFile() || bytes > 128 * 1024 * 1024) throw new Error('내보낼 미디어 합계가 128 MiB 한도를 넘습니다.');
    const data = await fs.readFile(resolved, { signal: ctx?.signal });
    entries.push([file, 'data:' + mime + ';base64,' + data.toString('base64')]);
  }
  return Object.fromEntries(entries);
}
async function publish(project, projectDir, format, outPath, ctx) {
  if (!formats.includes(format)) throw new Error('지원하는 내보내기 형식이 아닙니다.');
  if (!project || !Array.isArray(project.scenes) || !project.scenes.length) throw new Error('장면을 하나 이상 만들고 내보내세요.');
  project = { ...project, width: dimension(project.width, 1920), height: dimension(project.height, 1080),
    fps: typeof project.fps === 'number' && Number.isFinite(project.fps) ? Math.max(1, Math.min(120, project.fps)) : 30 };
  ctx?.signal?.throwIfAborted();
  ctx?.progress?.(10, '장면과 파일 확인');
  const assets = ['html', 'react', 'pptx', 'pdf', 'png'].includes(format) ? await embedAssets(project, projectDir, format, ctx) : {};
  let data;
  if (format === 'html') data = await webHtml(project, assets);
  if (format === 'react') data = await reactExport(project, assets);
  if (format === 'pptx') data = await deck(project, assets, ctx);
  if (format === 'pdf' || format === 'png') data = await browserSnapshot(project, assets, format, ctx);
  if (format === 'json') data = JSON.stringify(project, null, 2) + '\n';
  if (format === 'css') data = cssExport(project);
  if (format === 'lottie') data = JSON.stringify(lottieExport(project), null, 2) + '\n';
  if (format === 'skill') data = skillExport(project);
  ctx?.signal?.throwIfAborted();
  ctx?.progress?.(90, '디스크에 저장');
  const temp = outPath + '.' + randomUUID() + '.partial';
  try {
    await fs.writeFile(temp, data, { flag: 'wx', signal: ctx?.signal });
    ctx?.signal?.throwIfAborted();
    await fs.rename(temp, outPath);
  } finally {
    await fs.rm(temp, { force: true });
  }
  ctx?.progress?.(100, '저장 완료');
  return { path: outPath, format };
}

module.exports = { list: library.list, search: library.search, describe: library.describe, apply: library.apply, publish, formats };
