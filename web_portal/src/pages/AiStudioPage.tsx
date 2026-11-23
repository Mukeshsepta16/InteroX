import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, ScanSearch, Upload } from 'lucide-react';
import { api, errMsg, fileToDataUrl, mediaUrl } from '../api/client';
import { btnGhost, btnPrimary, Card, ErrorBox, Field, fmtINR, inputCls, PageHeader } from '../components/ui';

const ROOMS = ['Bedroom', 'Living room', 'Kitchen', 'Bathroom', 'Dining room', 'Office', 'Kids room'];
const STYLES = ['Modern', 'Minimalist', 'Scandinavian', 'Luxury', 'Traditional', 'Contemporary', 'Bohemian', 'Industrial'];
const COLOURS = ['Warm White', 'Charcoal', 'Sage Green', 'Navy Blue', 'Dusty Rose', 'Terracotta', 'Gold', 'Beige'];

interface Concept {
  conceptId: string; title: string; style: string; imageUrl: string; description: string; whyItSuits?: string; colorPalette: string[]; materials: string[];
  furnitureSuggestions: string[]; costBreakdown: Record<string, number>; totalEstimatedCostInr: number; withinBudget?: boolean | null;
  economyAlternative?: { total_estimated_cost_inr: number; within_budget?: boolean | null; changes: string[] }; aiNotice?: string; generationMethod?: string;
}

export const AiStudioPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string>('');
  const [roomType, setRoomType] = useState('Bedroom');
  const [dims, setDims] = useState({ length_ft: '', width_ft: '' });
  const [style, setStyle] = useState('Modern');
  const [colours, setColours] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [budget, setBudget] = useState('');
  const [numConcepts, setNumConcepts] = useState(2);
  const [error, setError] = useState('');
  const [analysing, setAnalysing] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);
  const [design, setDesign] = useState<any>(null);
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const dimensions = () => {
    const l = Number(dims.length_ft), w = Number(dims.width_ft);
    return l > 0 && w > 0 ? { length_ft: l, width_ft: w } : undefined;
  };

  const pick = async (f?: File) => {
    if (!f) return;
    setError(''); setAnalysis(null); setDesign(null);
    try { setPhoto(await fileToDataUrl(f, 1280)); } catch (e) { setError(errMsg(e)); }
  };

  const analyse = async () => {
    if (!photo) return setError('Upload a room photo first.');
    setError(''); setAnalysing(true);
    try { setAnalysis((await api.post('/room-analysis', { imageBase64: photo, roomType, dimensions: dimensions() })).data.data); }
    catch (e) { setError(errMsg(e, 'Analysis failed')); } finally { setAnalysing(false); }
  };

  const poll = (jobId: string) => {
    timer.current = window.setTimeout(async () => {
      try {
        const d = (await api.get(`/ai-designs/jobs/${jobId}`)).data.data;
        setDesign(d);
        if (d.status === 'queued' || d.status === 'processing') poll(jobId);
      } catch (e) { setError(errMsg(e)); }
    }, 1200);
  };

  const generate = async () => {
    if (!photo) return setError('Upload a room photo first.');
    setError(''); setDesign({ status: 'queued', progress: 5, concepts: [] });
    try {
      const d = (await api.post('/ai-designs/generate', {
        imageBase64: photo, roomType, designStyle: style, preferredColors: colours, customPrompt: prompt,
        budgetInr: budget ? Number(budget) : undefined, dimensions: dimensions(), numConcepts,
      })).data.data;
      setDesign(d); poll(d.aiJobId);
    } catch (e) { setDesign(null); setError(errMsg(e, 'Generation failed')); }
  };

  const running = design && (design.status === 'queued' || design.status === 'processing');

  return (
    <div className="space-y-6">
      <PageHeader title="AI Room Studio" subtitle="Upload a real room photo → analyse its structure → generate redesign previews of that same room." />
      {error && <ErrorBox message={error} />}

      <div className="grid lg:grid-cols-[360px_1fr] gap-6 items-start">
        <Card className="p-5 space-y-4">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
          <button onClick={() => fileRef.current?.click()} className="w-full border-2 border-dashed border-black/15 rounded-xl p-3 hover:border-[#B89B72] transition text-sm text-[#777777]">
            {photo ? <img src={photo} alt="Room" className="w-full rounded-lg" /> : <span className="flex flex-col items-center gap-2 py-8"><Upload className="w-6 h-6" />Click to upload a room photo</span>}
          </button>
          {photo && <button className="text-xs underline text-[#777777]" onClick={() => fileRef.current?.click()}>Change photo</button>}
          <Field label="Room"><select className={inputCls} value={roomType} onChange={(e) => setRoomType(e.target.value)}>{ROOMS.map((r) => <option key={r}>{r}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Length (ft)" hint="optional"><input type="number" min="1" className={inputCls} value={dims.length_ft} onChange={(e) => setDims({ ...dims, length_ft: e.target.value })} /></Field>
            <Field label="Width (ft)" hint="improves cost accuracy"><input type="number" min="1" className={inputCls} value={dims.width_ft} onChange={(e) => setDims({ ...dims, width_ft: e.target.value })} /></Field>
          </div>
          <button disabled={!photo || analysing} onClick={analyse} className={`${btnGhost} w-full`}><ScanSearch className="w-4 h-4" />{analysing ? 'Analysing…' : 'Analyse room'}</button>
          <hr className="border-black/5" />
          <Field label="Style"><select className={inputCls} value={style} onChange={(e) => setStyle(e.target.value)}>{STYLES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Preferred colours">
            <div className="flex flex-wrap gap-1.5">{COLOURS.map((c) => (
              <button key={c} type="button" onClick={() => setColours(colours.includes(c) ? colours.filter((x) => x !== c) : [...colours, c])}
                className={`px-2.5 py-1 rounded-full text-xs border ${colours.includes(c) ? 'bg-[#242424] text-white border-[#242424]' : 'border-black/10 hover:bg-[#F7F4EF]'}`}>{c}</button>))}</div>
          </Field>
          <Field label="Your requirements"><textarea rows={3} className={inputCls} placeholder="e.g. white and wooden tones, warm lighting, need a wardrobe and study table" value={prompt} onChange={(e) => setPrompt(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Budget (₹)"><input type="number" min="1" className={inputCls} value={budget} onChange={(e) => setBudget(e.target.value)} /></Field>
            <Field label="Concepts"><select className={inputCls} value={numConcepts} onChange={(e) => setNumConcepts(Number(e.target.value))}>{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select></Field>
          </div>
          <button disabled={!photo || running} onClick={generate} className={`${btnPrimary} w-full`}><Sparkles className="w-4 h-4" />{running ? 'Generating…' : 'Generate designs'}</button>
        </Card>

        <div className="space-y-6 min-w-0">
          {!analysis && !design && <Card className="p-12 text-center text-[#777777]"><Sparkles className="w-10 h-10 mx-auto mb-3 text-[#B89B72]/60" /><p className="font-medium text-[#242424]">Start with a photo of the room</p><p className="text-sm mt-1">The engine reads your actual photo — it is not a stock-image demo.</p></Card>}

          {analysis && (
            <Card className="p-5 space-y-4">
              <h2 className="font-serif text-lg">Room analysis</h2>
              <p className="text-sm text-[#555]">{analysis.layoutSummary}</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[['Original', analysis.originalImageUrl], ['Detected', analysis.annotatedImageUrl], ['Segmented', analysis.segmentationMaskUrl], ['Outline', analysis.outline2dUrl]].map(([l, u]) => (
                  <figure key={l}><img src={mediaUrl(u)} className="w-full aspect-[4/3] object-cover rounded-lg border border-black/5" /><figcaption className="text-[11px] text-center text-[#777777] mt-1">{l}</figcaption></figure>))}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                {[['Walls', `${analysis.structure?.wall_percentage}%`], ['Floor', `${analysis.structure?.floor_percentage}%`], ['Ceiling', `${analysis.structure?.ceiling_percentage}%`], ['Photo quality', analysis.imageQualityLabel]].map(([k, v]) => (
                  <div key={k} className="bg-[#F7F4EF] rounded-xl p-3"><div className="text-lg font-semibold capitalize">{v}</div><div className="text-[11px] text-[#777777]">{k}</div></div>))}
              </div>
              <div className="flex items-center gap-2">{(analysis.dominantColors || []).map((c: string) => <span key={c} title={c} className="w-7 h-7 rounded-full border border-black/10" style={{ background: c }} />)}</div>
              {(analysis.detectedObjects || []).length > 0 && <ul className="text-xs text-[#555] list-disc pl-5">{analysis.detectedObjects.map((o: any, i: number) => <li key={i}>{o.label} — {o.confidence_label || ''} confidence, {o.area_percentage}% of view</li>)}</ul>}
              {(analysis.warnings || []).map((w: string) => <p key={w} className="text-xs text-amber-700">⚠ {w}</p>)}
              <p className="text-[11px] text-[#999]">{analysis.disclaimer}</p>
            </Card>
          )}

          {design && (
            <div className="space-y-4">
              {running && <Card className="p-5"><p className="text-sm mb-2">Generating your designs… {design.progress}%</p><div className="h-2 bg-[#F0EDE8] rounded-full overflow-hidden"><div className="h-full bg-[#B89B72] transition-all" style={{ width: `${design.progress}%` }} /></div></Card>}
              {design.status === 'failed' && <ErrorBox message={design.error || 'Generation failed'} />}
              {(design.warnings || []).length > 0 && null}
              {(design.concepts || []).map((c: Concept) => {
                const orig = showOriginal[c.conceptId];
                return (
                  <Card key={c.conceptId} className="overflow-hidden">
                    <div className="grid md:grid-cols-2">
                      <div className="relative">
                        <img src={mediaUrl(orig ? design.originalImageUrl : c.imageUrl)} className="w-full h-full object-cover min-h-[240px]" />
                        <button onMouseDown={() => setShowOriginal({ ...showOriginal, [c.conceptId]: true })} onMouseUp={() => setShowOriginal({ ...showOriginal, [c.conceptId]: false })} onMouseLeave={() => setShowOriginal({ ...showOriginal, [c.conceptId]: false })}
                          onTouchStart={() => setShowOriginal({ ...showOriginal, [c.conceptId]: true })} onTouchEnd={() => setShowOriginal({ ...showOriginal, [c.conceptId]: false })}
                          className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/60 text-white text-xs">Hold to see original</button>
                      </div>
                      <div className="p-5 space-y-3 text-sm">
                        <h3 className="font-serif text-lg">{c.title}</h3>
                        <p className="text-[#555]">{c.description}</p>
                        {c.whyItSuits && <p className="text-xs text-[#777777]">{c.whyItSuits}</p>}
                        <div className="flex gap-2">{c.colorPalette.map((p, i) => <span key={i} title={p} className="w-7 h-7 rounded-full border border-black/10" style={{ background: p }} />)}</div>
                        <p className="text-xs"><b>Materials:</b> {c.materials.join(', ')}</p>
                        <p className="text-xs"><b>Furniture:</b> {c.furnitureSuggestions.join(', ')}</p>
                        <div className="bg-[#F7F4EF] rounded-xl p-3">
                          <div className="flex justify-between font-semibold"><span>Approx. cost</span><span>{fmtINR(c.totalEstimatedCostInr)}</span></div>
                          {c.withinBudget === false && c.economyAlternative && <p className="text-xs text-amber-700 mt-1">Above your budget. Economy option: {fmtINR(c.economyAlternative.total_estimated_cost_inr)} — {c.economyAlternative.changes.join('; ')}.</p>}
                          {c.withinBudget === true && <p className="text-xs text-emerald-700 mt-1">Within your budget.</p>}
                          <details className="mt-2 text-xs"><summary className="cursor-pointer text-[#B89B72]">Breakdown</summary>
                            {Object.entries(c.costBreakdown).map(([k, v]) => <div key={k} className="flex justify-between"><span className="capitalize">{k.replace('_', ' ')}</span><span>{fmtINR(v)}</span></div>)}</details>
                        </div>
                        {c.aiNotice && <p className="text-[11px] text-[#999]">{c.aiNotice}</p>}
                      </div>
                    </div>
                  </Card>);
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
