import React, { useState } from 'react';
import { Layers, TrendingDown, AlertCircle, Loader2 } from 'lucide-react';
import { apiClient } from '../api/client';

interface MaterialItem {
  name: string;
  category: string;
  qty_sqft: number;
  panel_key: string;
  sqft_per_panel: number;
  sheets_required: number;
  waste_pct: number;
  naive_sheets: number;
  sheets_saved: number;
  offcut_reuse: string;
}

interface OptimizationResult {
  items: MaterialItem[];
  total_waste_saved_vs_naive: number;
  summary: string;
  disclaimer: string;
}

interface Props {
  quotationId: string;
}

const ACCENT = '#B89B72';

export default function MaterialOptimizerPanel({ quotationId }: Props) {
  const [result, setResult] = useState<OptimizationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setLoading(true);
    setError('');
    try {
      const res: any = await apiClient.post(`/quotations/${quotationId}/optimize-materials`, {});
      setResult(res.data || null);
    } catch (e: any) {
      setError(e.message || 'Optimisation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border bg-white p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers size={18} style={{ color: ACCENT }} />
          <h3 className="font-semibold text-gray-800 text-sm">Material Optimizer</h3>
        </div>
        <button
          onClick={run}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white rounded-lg disabled:opacity-60"
          style={{ background: ACCENT }}
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : <TrendingDown size={12} />}
          {loading ? 'Optimising…' : 'Optimise sheets & tiles'}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-600">
          <AlertCircle size={13} /> {error}
        </div>
      )}

      {!result && !loading && !error && (
        <p className="text-xs text-gray-400 italic">
          Click "Optimise" to compute exact sheet and tile counts for flooring, plywood, and laminates
          in this BOQ, reducing material waste and over-ordering.
        </p>
      )}

      {result && (
        <>
          {/* Summary banner */}
          <div className="rounded-lg px-4 py-3 text-sm text-white" style={{ background: ACCENT }}>
            <span className="font-semibold">{result.summary}</span>
          </div>

          {/* Items table */}
          {result.items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-gray-400 border-b">
                    <th className="text-left pb-1.5 pr-3">Item</th>
                    <th className="text-right pb-1.5 pr-2">Qty (sqft)</th>
                    <th className="text-right pb-1.5 pr-2">Sheets needed</th>
                    <th className="text-right pb-1.5 pr-2">Naive order</th>
                    <th className="text-right pb-1.5 pr-2">Saved</th>
                    <th className="text-right pb-1.5">Waste %</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((item, i) => (
                    <React.Fragment key={i}>
                      <tr className="border-b">
                        <td className="py-1.5 pr-3 text-gray-800 font-medium">{item.name}</td>
                        <td className="py-1.5 pr-2 text-right text-gray-600">{item.qty_sqft}</td>
                        <td className="py-1.5 pr-2 text-right font-semibold" style={{ color: ACCENT }}>{item.sheets_required}</td>
                        <td className="py-1.5 pr-2 text-right text-gray-400 line-through">{item.naive_sheets}</td>
                        <td className="py-1.5 pr-2 text-right text-green-600 font-semibold">
                          {item.sheets_saved > 0 ? `−${item.sheets_saved}` : '—'}
                        </td>
                        <td className="py-1.5 text-right">
                          <span className={`font-medium ${item.waste_pct > 20 ? 'text-orange-500' : 'text-green-600'}`}>
                            {item.waste_pct}%
                          </span>
                        </td>
                      </tr>
                      {item.offcut_reuse && (
                        <tr>
                          <td colSpan={6} className="pb-2 text-xs text-gray-400 italic pl-1">{item.offcut_reuse}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-gray-400 italic">No sheet/tile items found in this BOQ to optimise.</p>
          )}

          {/* Disclaimer */}
          <div className="flex items-start gap-1.5 text-xs text-gray-400 italic">
            <AlertCircle size={11} className="mt-0.5 flex-shrink-0" />
            {result.disclaimer}
          </div>
        </>
      )}
    </div>
  );
}
