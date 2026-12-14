import { env } from '../config/env';

export interface SeoAnalysis {
  score: number;
  grade?: string;
  issues: Array<{ type: string; message: string; severity?: string }>;
  suggestions?: string[];
  metrics?: Record<string, number | string | boolean>;
}

export interface SpamCheck {
  isSpam: boolean;
  score: number;
  reasons: string[];
}

/**
 * Thin client for python-services (FastAPI).
 * Only the two endpoints that actually exist are declared: /seo/analyze and
 * /spam/check. Every call degrades gracefully when PYTHON_SERVICE_URL is unset
 * or the service is down, so the CMS keeps working without it.
 */
class PythonService {
  private readonly baseUrl: string | null;
  private readonly timeoutMs = 4000;

  constructor(baseUrl: string | null) {
    this.baseUrl = baseUrl;
  }

  get enabled(): boolean {
    return Boolean(this.baseUrl);
  }

  private async request<T>(path: string, body: unknown): Promise<T | null> {
    if (!this.baseUrl) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        console.warn(`[python] ${path} responded ${response.status}`);
        return null;
      }
      return (await response.json()) as T;
    } catch (error) {
      console.warn(`[python] ${path} unavailable:`, (error as Error).message);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async analyzeSeo(input: {
    title: string;
    content: string;
    keywords?: string[];
  }): Promise<SeoAnalysis | null> {
    return this.request<SeoAnalysis>('/seo/analyze', {
      title: input.title,
      content: input.content,
      keywords: input.keywords ?? [],
    });
  }

  async checkSpam(input: {
    content: string;
    author?: string;
    email?: string;
  }): Promise<SpamCheck | null> {
    return this.request<SpamCheck>('/spam/check', input);
  }
}

export const pythonService = new PythonService(env.pythonServiceUrl);
