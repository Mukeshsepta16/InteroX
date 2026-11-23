/**
 * greenScore.ts — BuildSense Phase 1.5
 *
 * Computes a project sustainability score from BOQ lineItems and their
 * associated material eco-ratings. All scores are advisory / indicative.
 * Rates live in the Material catalog DB, not in this file.
 */

export interface EcoRating {
  recycledContentPct?: number; // 0-100
  vocLevel?: 'low' | 'medium' | 'high';
  durabilityYears?: number;
  certifications?: string[];
  indicativeScore?: number; // 0-10, admin-editable
}

export interface GreenScoreSuggestion {
  lineItemName: string;
  category: string;
  currentScore: number;
  suggestedSwap: string;
  estimatedScoreGain: number;
  estimatedCostDelta: number; // positive = more expensive
  reason: string;
}

export interface ProjectGreenScore {
  score: number; // 0-10, weighted average
  label: 'Poor' | 'Fair' | 'Good' | 'Excellent';
  breakdown: Array<{ name: string; category: string; score: number; weight: number }>;
  suggestions: GreenScoreSuggestion[];
  disclaimer: string;
}

/** VOC level penalty: low = 0, medium = -1, high = -2.5 */
function vocPenalty(level?: string): number {
  if (level === 'low') return 0;
  if (level === 'high') return -2.5;
  return -1; // medium or unknown
}

/**
 * Compute an indicative green score for one material item.
 * Returns 0-10. Uses indicativeScore if already set by admin.
 */
export function itemGreenScore(eco?: EcoRating): number {
  if (!eco) return 5; // neutral default
  if (eco.indicativeScore !== undefined) return Math.max(0, Math.min(10, eco.indicativeScore));

  // Derive from components
  const recycledPct = eco.recycledContentPct ?? 0;
  const recycledScore = (recycledPct / 100) * 4; // up to 4 pts
  const vocScore = 3 + vocPenalty(eco.vocLevel); // 0.5-3 pts
  const durability = eco.durabilityYears ?? 10;
  const durabilityScore = Math.min(3, (durability / 20) * 3); // up to 3 pts
  const raw = recycledScore + vocScore + durabilityScore;
  return Math.round(Math.max(0, Math.min(10, raw)) * 10) / 10;
}

function labelFromScore(score: number): ProjectGreenScore['label'] {
  if (score >= 8) return 'Excellent';
  if (score >= 6) return 'Good';
  if (score >= 4) return 'Fair';
  return 'Poor';
}

/**
 * computeProjectGreenScore
 *
 * @param lineItems  BOQ lineItems from Quotation
 * @param materials  Map of rateCardId (string) → { name, category, ecoRating }
 *                   Caller builds this from Material catalog query.
 */
export function computeProjectGreenScore(
  lineItems: Array<{ name: string; category: string; qty: number; rate: number; amount: number; rateCardId?: any; greenScore?: number }>,
  materials: Map<string, { name: string; category: string; ecoRating?: EcoRating }>
): ProjectGreenScore {
  const breakdown: ProjectGreenScore['breakdown'] = [];
  let totalWeight = 0;
  let weightedSum = 0;

  for (const li of lineItems) {
    const matKey = String(li.rateCardId || '');
    const mat = matKey ? materials.get(matKey) : undefined;
    const eco = mat?.ecoRating;
    const score = li.greenScore ?? itemGreenScore(eco);
    const weight = li.amount || 1; // weight by cost contribution
    breakdown.push({ name: li.name, category: li.category, score, weight });
    weightedSum += score * weight;
    totalWeight += weight;
  }

  const finalScore = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 5;

  // Generate top-3 suggestions for low-scoring, high-cost items
  const suggestions: GreenScoreSuggestion[] = breakdown
    .filter(b => b.score < 6)
    .sort((a, b) => b.weight - a.weight) // highest cost first
    .slice(0, 3)
    .map(b => ({
      lineItemName: b.name,
      category: b.category,
      currentScore: b.score,
      suggestedSwap: `Low-VOC / recycled-content alternative for ${b.name}`,
      estimatedScoreGain: Math.min(10 - b.score, 2.5),
      estimatedCostDelta: 0, // Actual delta needs vendor data; set to 0 until vendor hub
      reason: 'Item has a below-average eco rating. Switching to a certified low-VOC or recycled-content product can improve the project score.',
    }));

  return {
    score: finalScore,
    label: labelFromScore(finalScore),
    breakdown,
    suggestions,
    disclaimer:
      'Green scores are indicative and based on admin-entered eco ratings. They do not constitute a formal environmental certification.',
  };
}
