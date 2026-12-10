/**
 * BoqEditor — BOQ line-item editor embedded inside QuotationsPage.
 *
 * Usage:
 *   <BoqEditor quotation={q} designId={q.designId} onUpdated={reload} />
 */
import React, { useState } from 'react';
import {
  Sparkles, ChevronDown, ChevronUp, Plus, Trash2,
  Check, X, AlertTriangle, Lightbulb, Loader2,
} from 'lucide-react';
import { api, errMsg } from '../api/client';
import { btnPrimary, btnGhost, inputCls, fmtINR, ErrorBox } from './ui';
import MaterialOptimizerPanel from './MaterialOptimizerPanel';
import GreenScorePanel from './GreenScorePanel';

type Tier = 'economy' | 'standard' | 'premium';

interface LineItem {
  _id?: string;
  category: string;
  name: string;
  qty: number;
  unit: string;
  rate: number;
  tier: Tier;
  amount: number;
  source: 'ai' | 'manual';
  assumption?: string;
  rateCardId?: string;
}

interface Quotation {
  _id: string;
  status: string;
  lineItems?: LineItem[];
  boqWarnings?: string[];
  missingScope?: string[];
  boqSubtotal?: number;
  designId?: string;
}

interface Props {
  quotation: Quotation;
  onUpdated: () => void;
}

const TIERS: Tier[] = ['economy', 'standard', 'premium'];
const TIER_LABEL: Record<Tier, string> = { economy: 'Eco', standard: 'Std', premium: 'Pro' };
const TIER_CLS: Record<Tier, string> = {
  economy: 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-300',
  standard: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-300',
  premium: 'bg-purple-50 text-purple-700 border-purple-200 ring-purple-300',
};

const TierSwitch: React.FC<{
  value: Tier; onChange: (t: Tier) => void; disabled?: boolean;
}> = ({ value, onChange, disabled }) => (
  <div className="flex gap-1">
    {TIERS.map(t => (
      <button
        key={t}
        disabled={disabled}
        onClick={() => onChange(t)}
        className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
          value === t ? `${TIER_CLS[t]} ring-1` : 'bg-white text-[#777] border-black/10 hover:border-black/20'
        } disabled:opacity-40`}
      >
        {TIER_LABEL[t]}
      </button>
    ))}
  </div>
);

export const BoqEditor: React.FC<Props> = ({ quotation, onUpdated }) => {
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [localItems, setLocalItems] = useState<LineItem[]>(quotation.lineItems || []);
  const [warnings, setWarnings] = useState<string[]>(quotation.boqWarnings || []);
  const [missing, setMissing] = useState<string[]>(quotation.missingScope || []);
  const [showMissing, setShowMissing] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [addingLine, setAddingLine] = useState(false);
  const [newLine, setNewLine] = useState({ category: '', name: '', qty: '', unit: 'sqft', rate: '', tier: 'standard' as Tier, assumption: '' });
  const [tierLoading, setTierLoading] = useState<string | null>(null);

  const isLocked = ['approved', 'rejected'].includes(quotation.status);

  // ── Generate BOQ from AI design ───────────────────────────────────────────
  const generateBoq = async () => {
    if (!quotation.designId) return;
    setGenerating(true);
    setGenError('');
    try {
      const { data } = await api.post(`/ai-designs/${quotation.designId}/generate-boq`, {});
      const result = data.data;
      setLocalItems(result.lineItems || []);
      setWarnings(result.boqWarnings || []);
      setMissing(result.missingScope || []);
      // Persist to quotation
      await api.patch(`/quotations/${quotation._id}`, {
        lineItems: result.lineItems,
        boqWarnings: result.boqWarnings,
        missingScope: result.missingScope,
        boqSubtotal: result.subtotal,
        boqGeneratedAt: new Date().toISOString(),
      });
      onUpdated();
    } catch (e) {
      setGenError(errMsg(e));
    } finally {
      setGenerating(false);
    }
  };

  // ── Tier switch ──────────────────────────────────────────────────────────
  const changeTier = async (item: LineItem, tier: Tier) => {
    if (!item._id) return;
    setTierLoading(item._id);
    try {
      const { data } = await api.patch(`/quotations/${quotation._id}/boq-line/${item._id}`, { tier });
      const updated = (data.data.lineItems || []) as LineItem[];
      setLocalItems(updated);
    } catch (e) {
      alert(errMsg(e));
    } finally {
      setTierLoading(null);
    }
  };

  // ── Qty edit ─────────────────────────────────────────────────────────────
  const changeQty = async (item: LineItem, qty: number) => {
    if (!item._id || isNaN(qty) || qty < 0) return;
    try {
      const { data } = await api.patch(`/quotations/${quotation._id}/boq-line/${item._id}`, { qty });
      setLocalItems((data.data.lineItems || []) as LineItem[]);
    } catch (e) {
      alert(errMsg(e));
    }
  };

  // ── Delete line ───────────────────────────────────────────────────────────
  const deleteLine = async (item: LineItem) => {
    if (!item._id) return;
    try {
      const { data } = await api.delete(`/quotations/${quotation._id}/boq-line/${item._id}`);
      setLocalItems((data.data.lineItems || []) as LineItem[]);
    } catch (e) {
      alert(errMsg(e));
    }
  };

  // ── Add manual line ───────────────────────────────────────────────────────
  const addLine = async () => {
    const qty = Number(newLine.qty);
    const rate = Number(newLine.rate);
    if (!newLine.name.trim() || !newLine.category.trim() || isNaN(qty) || isNaN(rate)) return;
    try {
      const { data } = await api.post(`/quotations/${quotation._id}/boq-line`, { ...newLine, qty, rate });
      setLocalItems((data.data.lineItems || []) as LineItem[]);
      setAddingLine(false);
      setNewLine({ category: '', name: '', qty: '', unit: 'sqft', rate: '', tier: 'standard', assumption: '' });
    } catch (e) {
      alert(errMsg(e));
    }
  };

  // ── Apply BOQ → quotation ────────────────────────────────────────────────
  const applyBoq = async () => {
    if (!confirm('Apply BOQ to this quotation? This will update the official line items and totals.')) return;
    setApplying(true);
    setApplyError('');
    try {
      await api.patch(`/quotations/${quotation._id}/apply-boq`, {});
      onUpdated();
    } catch (e) {
      setApplyError(errMsg(e));
    } finally {
      setApplying(false);
    }
  };

  const subtotal = localItems.reduce((s, i) => s + (i.amount || 0), 0);

  return (
    <div className="space-y-5">

      {/* Generate header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#242424]">AI-Generated Bill of Quantities</h3>
          <p className="text-xs text-[#777] mt-0.5">
            All quantities and costs are AI estimates. Review and adjust before sending to customer.
          </p>
        </div>
        {quotation.designId && !isLocked && (
          <button
            className={btnPrimary}
            onClick={generateBoq}
            disabled={generating}
          >
            {generating
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</>
              : <><Sparkles className="w-4 h-4" /> {localItems.length ? 'Re-generate BOQ' : 'Generate BOQ'}</>
            }
          </button>
        )}
      </div>

      {genError && <ErrorBox message={genError} />}

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-amber-700 mb-1">AI warnings</p>
            <ul className="text-xs text-amber-600 space-y-0.5">
              {warnings.map((w, i) => <li key={i}>• {w}</li>)}
            </ul>
          </div>
        </div>
      )}

      {/* Line items table */}
      {localItems.length > 0 ? (
        <div className="bg-white rounded-2xl border border-black/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#F7F4EF] border-b border-black/5">
                <tr>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777]">Category</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777]">Item</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777]">Qty</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777]">Unit</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777]">Rate</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777]">Tier</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777] text-right">Amount</th>
                  {!isLocked && <th className="px-3 py-2.5 w-8" />}
                </tr>
              </thead>
              <tbody>
                {localItems.map((item, idx) => (
                  <tr key={item._id || idx} className="border-b border-black/5 hover:bg-[#FAFAF8] transition">
                    <td className="px-3 py-2 text-xs">
                      <span className="inline-block bg-[#F7F4EF] text-[#555] rounded-md px-2 py-0.5">{item.category}</span>
                    </td>
                    <td className="px-3 py-2 text-sm font-medium max-w-[200px]">
                      <div className="truncate">{item.name}</div>
                      {item.assumption && (
                        <div className="text-[11px] text-[#999] truncate">{item.assumption}</div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {!isLocked ? (
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          defaultValue={item.qty}
                          onBlur={e => changeQty(item, Number(e.target.value))}
                          className="w-20 border border-black/10 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#B89B72]/40"
                        />
                      ) : (
                        <span className="text-sm">{item.qty}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-sm text-[#666]">{item.unit}</td>
                    <td className="px-3 py-2 text-sm font-medium">{fmtINR(item.rate)}</td>
                    <td className="px-3 py-2">
                      {!isLocked ? (
                        tierLoading === item._id
                          ? <Loader2 className="w-4 h-4 animate-spin text-[#B89B72]" />
                          : <TierSwitch value={item.tier} onChange={t => changeTier(item, t)} />
                      ) : (
                        <span className={`text-xs font-medium px-2 py-0.5 rounded border ${TIER_CLS[item.tier]}`}>{item.tier}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-sm font-semibold text-right">{fmtINR(item.amount)}</td>
                    {!isLocked && (
                      <td className="px-3 py-2">
                        <button
                          onClick={() => deleteLine(item)}
                          className="text-[#bbb] hover:text-red-400 transition"
                          title="Remove line"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F7F4EF]">
                <tr>
                  <td colSpan={!isLocked ? 6 : 6} className="px-3 py-3 text-sm font-semibold text-right text-[#242424]">
                    BOQ Subtotal
                  </td>
                  <td className="px-3 py-3 text-sm font-bold text-right text-[#242424]">{fmtINR(subtotal)}</td>
                  {!isLocked && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        !generating && (
          <div className="bg-white rounded-2xl border border-dashed border-black/15 p-10 text-center text-sm text-[#999]">
            {quotation.designId
              ? 'No BOQ yet. Click "Generate BOQ" to create one from the AI design.'
              : 'No BOQ yet. Attach a design to this quotation to generate one, or add lines manually.'}
          </div>
        )
      )}

      {/* Add manual line */}
      {!isLocked && (
        <div>
          {!addingLine ? (
            <button className={btnGhost} onClick={() => setAddingLine(true)}>
              <Plus className="w-4 h-4" /> Add line manually
            </button>
          ) : (
            <div className="bg-white rounded-2xl border border-black/10 p-4 space-y-3">
              <p className="text-sm font-semibold text-[#242424]">Add manual line</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input className={inputCls} placeholder="Category" value={newLine.category} onChange={e => setNewLine(l => ({ ...l, category: e.target.value }))} />
                <input className={`${inputCls} col-span-2`} placeholder="Item name" value={newLine.name} onChange={e => setNewLine(l => ({ ...l, name: e.target.value }))} />
                <select className={inputCls} value={newLine.unit} onChange={e => setNewLine(l => ({ ...l, unit: e.target.value }))}>
                  {['sqft', 'rft', 'nos', 'lumpsum', 'running_meter', 'cubic_ft'].map(u => <option key={u}>{u}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input type="number" className={inputCls} placeholder="Qty" value={newLine.qty} onChange={e => setNewLine(l => ({ ...l, qty: e.target.value }))} />
                <input type="number" className={inputCls} placeholder="Rate (₹)" value={newLine.rate} onChange={e => setNewLine(l => ({ ...l, rate: e.target.value }))} />
                <input className={inputCls} placeholder="Assumption (optional)" value={newLine.assumption} onChange={e => setNewLine(l => ({ ...l, assumption: e.target.value }))} />
              </div>
              <div className="flex gap-3">
                <button className={btnPrimary} onClick={addLine}><Check className="w-4 h-4" /> Add</button>
                <button className={btnGhost} onClick={() => setAddingLine(false)}><X className="w-4 h-4" /> Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Missing scope suggestions */}
      {missing.length > 0 && (
        <div className="bg-white rounded-2xl border border-black/10 overflow-hidden">
          <button
            className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-[#242424] hover:bg-[#FAFAF8] transition"
            onClick={() => setShowMissing(v => !v)}
          >
            <span className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-[#B89B72]" />
              Suggested additions ({missing.length} items commonly missed)
            </span>
            {showMissing ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showMissing && (
            <div className="border-t border-black/5 px-4 py-3">
              <ul className="space-y-1.5">
                {missing.map((item, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-[#444]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#B89B72] shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-[#999] mt-3">
                These items appear frequently for this room type. Add them manually above if needed.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Apply BOQ to quotation */}
      {localItems.length > 0 && !isLocked && (
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-black/5">
          {applyError && <ErrorBox message={applyError} />}
          <button
            className={`${btnPrimary} bg-[#B89B72] hover:bg-[#a08864]`}
            onClick={applyBoq}
            disabled={applying}
          >
            {applying ? <><Loader2 className="w-4 h-4 animate-spin" /> Applying…</> : <><Check className="w-4 h-4" /> Apply BOQ to quotation</>}
          </button>
          <p className="text-xs text-[#999]">
            Copies these lines to the official quotation totals. Requires designer review before sending to customer.
          </p>
        </div>
      )}

      {/* BuildSense: Material Optimizer + Green Score */}
      {localItems.length > 0 && (
        <div className="mt-4 space-y-4">
          <MaterialOptimizerPanel quotationId={String(quotation._id)} />
          <GreenScorePanel quotationId={String(quotation._id)} />
        </div>
      )}
    </div>
  );
};
