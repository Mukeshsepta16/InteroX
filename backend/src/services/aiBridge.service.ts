import { config } from '../config';
import { HttpError } from '../utils/http';

type Method = 'GET' | 'POST';

async function callAiEngine<T>(path: string, method: Method = 'GET', body?: unknown, timeoutMs = 90_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${config.aiUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-API-Key': config.aiKey },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') throw new HttpError(504, 'The AI engine took too long to respond. Try a smaller image.');
    throw new HttpError(503, `The AI engine is not reachable at ${config.aiUrl}. Start it first (see README, "Start the AI engine").`);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const j: any = await response.json();
      detail = typeof j?.detail === 'string' ? j.detail : JSON.stringify(j?.detail ?? j);
    } catch {
      detail = await response.text().catch(() => '');
    }
    if (response.status === 403) {
      throw new HttpError(502, 'The AI engine rejected our API key. AI_INTERNAL_API_KEY must match in the backend and the AI engine.');
    }
    if (response.status === 404) throw new HttpError(404, detail || 'Not found in AI engine');
    if (response.status >= 400 && response.status < 500) throw new HttpError(400, detail || 'The AI engine could not process this request');
    throw new HttpError(502, `AI engine error (${response.status}): ${detail}`);
  }
  return (await response.json()) as T;
}

export interface AiJob {
  job_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  concepts: Array<Record<string, any>>;
  error?: string;
  provider?: string;
  original_image_url?: string;
}

export const aiBridgeService = {
  health: () => callAiEngine<Record<string, any>>('/health', 'GET', undefined, 5_000),
  analyzeRoom: (payload: Record<string, unknown>) => callAiEngine<Record<string, any>>('/api/v1/ai/analyze-room', 'POST', payload, 120_000),
  queueDesignGeneration: (payload: Record<string, unknown>) => callAiEngine<AiJob>('/api/v1/ai/generate-design', 'POST', payload, 60_000),
  getJobStatus: (jobId: string) => callAiEngine<AiJob>(`/api/v1/ai/jobs/${encodeURIComponent(jobId)}`, 'GET', undefined, 15_000),
  estimateCost: (payload: Record<string, unknown>) => callAiEngine<Record<string, any>>('/api/v1/ai/estimate-cost', 'POST', payload, 15_000),
  getRecommendations: (payload: Record<string, unknown>) => callAiEngine<Array<Record<string, any>>>('/api/v1/ai/recommendations', 'POST', payload, 15_000),
  // BuildSense BOQ
  generateBoq: (payload: Record<string, unknown>) => callAiEngine<Record<string, any>>('/api/v1/ai/boq/generate', 'POST', payload, 60_000),
  detectScope:  (payload: Record<string, unknown>) => callAiEngine<Record<string, any>>('/api/v1/ai/boq/scope',    'POST', payload, 15_000),
  // Generic POST helper for new endpoints
  post: (path: string, payload: Record<string, unknown>) => callAiEngine<Record<string, any>>(path, 'POST', payload, 60_000),
};
