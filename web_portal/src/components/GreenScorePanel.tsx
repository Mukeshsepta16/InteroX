import React, { useState } from 'react';
import { Leaf, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { apiClient } from '../api/client';

interface GreenScoreBreakdownItem {
  name: string;
  category: string;
  score: number;
  weight: number;
}

interface GreenScoreSuggestion {
  lineItemName: string;
  category: string;
  currentScore: number;
  suggestedSwap: string;
  estimatedScoreGain: number;
  estimatedCostDelta: number;
  reason: string;
}

interface GreenScoreData {
  score: number;
  label: 'Poor' | 'Fair' | 'Good' | 'Excellent';
  breakdown: GreenScoreBreakdownItem[];
  suggestions: GreenScoreSuggestion[];
  disclaimer: string;
}

interface Props {
  quotationId: string;
}

const ACCENT = '#B89B72';

const LABEL_COLOUR: Record<string, string> = {
  Poor: '#ef4444',
  Fair: '#f59e0b',
  Good: '#22c55e',
  Excellent: '#16a34a',
};

function ScoreGauge({ score, label }: { score: number; label: string }) {
  const colour = LABEL_COLOUR[label] ?? ACCENT;
  const pct = (score / 10) * 100;
  return (
    <div className="flex items-center gap-4">
      <div className="relative w-16 h-16 flex-shrink-0">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="#f3f4f6" strokeWidth="3" />
          <circle cx="18" cy="18" r="15" fill="none" stroke={colour} strokeWidth="3"
            strokeDasharray={`${pct * 0.942} 94.2`} strokeLinecap="round" />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold" style={{ color: colour }}>
          {score.toFixed(1)}
        </span>
      </div>
      <div>
        <div className="text-lg font-semibold" style={{ color: colour }}>{label}</div>
        <div className="text-xs text-gray-400">Eco score out of 10</div>
      </div>
    </div>
  );
}

export default function GreenScorePanel({ quotationId }: Props) {
  const [data, setData] = useState<GreenScoreData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showBreakdown, setShowBreakdown] = useState(false);

  const run = async () => {
    setLoading(true);
    setError('');
    try {
      const res: any = await apiClient.get(`/quotations/${quotationId}/green-score`);
      setData(res.data || null);
    } catch (e: any) {
      setError(e.message || 'Failed to compute green score');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border bg-white p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Leaf size={18} style={{ color: '#22c55e' }} />
          <h3 className="font-semibold text-gray-800 text-sm">Green Score</h3>
        </div>
        <button
          onClick={run}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white rounded-lg disabled:opacity-60"
          style={{ background: '#22c55e' }}
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : <Leaf size={12} />}
          {loading ? 'Computing…' : 'Compute score'}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-600">
          <AlertCircle size={13} /> {error}
        </div>
      )}

      {!data && !loading && !error && (
        <p className="text-xs text-gray-400 italic">
          Compute an indicative sustainability score for this project based on material eco ratings.
          Scores are advisory and labelled as estimates.
        </p>
      )}

      {data && (
        <>
          <ScoreGauge score={data.score} label={data.label} />

          {/* Suggestions */}
          {data.suggestions.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Greener Swaps</h4>
              {data.suggestions.map((s, i) => (
                <div key={i} className="rounded-lg border-l-4 bg-green-50 pl-3 pr-3 py-2.5" style={{ borderColor: '#22c55e' }}>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
                    <span className="text-gray-400">{s.lineItemName}</span>
                    <ArrowRight size={11} className="text-gray-400" />
                    <span>{s.suggestedSwap}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{s.reason}</p>
                  <div className="flex gap-3 mt-1 text-xs">
                    <span className="text-green-600 font-medium">+{s.estimatedScoreGain} pts score</span>
                    {s.estimatedCostDelta !== 0 && (
                      <span className={s.estimatedCostDelta > 0 ? 'text-orange-500' : 'text-green-600'}>
                        {s.estimatedCostDelta > 0 ? `+₹${s.estimatedCostDelta}` : `-₹${Math.abs(s.estimatedCostDelta)}`} est. cost
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Breakdown toggle */}
          <button onClick={() => setShowBreakdown(v => !v)} className="text-xs text-gray-400 hover:text-gray-600 underline">
            {showBreakdown ? 'Hide' : 'Show'} item breakdown
          </button>
          {showBreakdown && (
            <table className="w-full text-xs mt-1">
              <thead>
                <tr className="text-gray-400 border-b">
                  <th className="text-left pb-1">Item</th>
                  <th className="text-left pb-1">Category</th>
                  <th className="text-right pb-1">Score /10</th>
                </tr>
              </thead>
              <tbody>
                {data.breakdown.map((b, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="py-1 text-gray-700">{b.name}</td>
                    <td className="py-1 text-gray-500">{b.category}</td>
                    <td className="py-1 text-right font-medium" style={{ color: b.score >= 7 ? '#22c55e' : b.score >= 5 ? '#f59e0b' : '#ef4444' }}>
                      {b.score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Disclaimer */}
          <div className="flex items-start gap-1.5 text-xs text-gray-400 italic">
            <AlertCircle size={11} className="mt-0.5 flex-shrink-0" />
            {data.disclaimer}
          </div>
        </>
      )}
    </div>
  );
}
