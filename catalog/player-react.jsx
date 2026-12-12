export {project};
export default function LocalStudioComposition() {
  const surface = useRef(null);
  const requested = useRef(null);
  const latest = useRef({scene:project.scenes[0], sec:0});
  const repaint = useRef(null);
  const drawing = useRef(false);
  const alive = useRef(false);
  const position = useRef(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const lengths = project.scenes.map(scene => Number(scene.duration) || 4);
  const total = lengths.reduce((a,b) => a+b, 0);
  let index = 0, start = 0;
  while (index < lengths.length - 1 && time >= start + lengths[index]) start += lengths[index++];
  const local = Math.max(0, Math.min(lengths[index] - .001, time - start));
  function seek(value) { position.current = value; setTime(value); }
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; requested.current = null; };
  }, []);
  useEffect(() => {
    async function paint() {
      requested.current = latest.current;
      if (drawing.current) return;
      drawing.current = true;
      try {
        while (alive.current && requested.current) {
          const {scene, sec} = requested.current;
          requested.current = null;
          await window.StudioScene.draw(surface.current, scene, sec, file => Object.hasOwn(files, file) ? files[file] : '', project.width, project.height);
        }
        if (alive.current) setError('');
      } catch (err) {
        if (alive.current) { setError(err.message); setPlaying(false); }
      } finally { drawing.current = false; }
    }
    repaint.current = paint;
    const observer = new ResizeObserver(paint);
    observer.observe(surface.current);
    void paint();
    return () => { repaint.current = null; observer.disconnect(); };
  }, []);
  useEffect(() => {
    latest.current = {scene:project.scenes[index], sec:local};
    if (repaint.current) void repaint.current();
  }, [index, local]);
  useEffect(() => {
    if (!playing) return;
    let frame, previous = performance.now();
    function tick(now) {
      const next = Math.min(total, position.current + (now - previous) / 1000);
      previous = now;
      seek(next);
      if (next === total) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, total]);
  return <section aria-label={project.name || 'LocalStudio'}>
    <div ref={surface} data-ls-timeline="true" style={{width:'100%', aspectRatio:project.width+'/'+project.height, position:'relative', overflow:'hidden'}} />
    <button type="button" onClick={() => { if (time >= total) seek(0); setPlaying(!playing); }}>{playing ? '일시정지' : '재생'}</button>
    <label>장면 <select value={index} onChange={e => seek(lengths.slice(0,+e.target.value).reduce((a,b) => a+b,0))}>
      {project.scenes.map((scene,i) => <option key={i} value={i}>{scene.title || i+1}</option>)}
    </select></label>
    <label>시간 <input type="range" min="0" max={lengths[index]} step="0.04" value={local} onChange={e => seek(start + +e.target.value)} /></label>
    {error && <p role="alert">{error}</p>}
  </section>;
}
