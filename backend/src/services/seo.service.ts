import { pythonService, type SeoAnalysis } from './python.service';
import { stripTags } from '../utils/sanitize';

export interface SeoIssue {
  type: string;
  message: string;
  severity: 'info' | 'warning' | 'error';
}

export interface SeoReport {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  issues: SeoIssue[];
  suggestions: string[];
  metrics: {
    titleLength: number;
    descriptionLength: number;
    wordCount: number;
    headings: number;
    keywordDensity: number;
    hasFeaturedImage: boolean;
  };
  source: 'python-service' | 'local';
}

function gradeFor(score: number): SeoReport['grade'] {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

/**
 * Deterministic local scoring, used when the Python service is unreachable so
 * the endpoint always answers something useful.
 */
export function localAnalyze(input: {
  title: string;
  content: string;
  seoDescription?: string;
  keywords?: string[];
  hasFeaturedImage?: boolean;
}): SeoReport {
  const text = stripTags(input.content);
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const headings = (input.content.match(/<h[1-3][\s>]/gi) ?? []).length;

  const issues: SeoIssue[] = [];
  const suggestions: string[] = [];
  let score = 100;

  const titleLength = input.title.trim().length;
  if (titleLength < 30) {
    issues.push({ type: 'title', message: 'Title is shorter than 30 characters', severity: 'warning' });
    suggestions.push('Aim for a 50-60 character title so it is not truncated in search results.');
    score -= 10;
  } else if (titleLength > 60) {
    issues.push({ type: 'title', message: 'Title is longer than 60 characters', severity: 'warning' });
    score -= 8;
  }

  const descriptionLength = (input.seoDescription ?? '').trim().length;
  if (descriptionLength === 0) {
    issues.push({ type: 'description', message: 'Missing meta description', severity: 'error' });
    suggestions.push('Write a 120-160 character meta description.');
    score -= 20;
  } else if (descriptionLength < 70 || descriptionLength > 160) {
    issues.push({
      type: 'description',
      message: 'Meta description should be between 70 and 160 characters',
      severity: 'warning',
    });
    score -= 8;
  }

  if (wordCount < 300) {
    issues.push({ type: 'content', message: 'Content is under 300 words', severity: 'warning' });
    suggestions.push('Longer, structured articles rank better. Aim for 800+ words on pillar pages.');
    score -= 15;
  }

  if (headings === 0) {
    issues.push({ type: 'structure', message: 'No H2/H3 headings found', severity: 'warning' });
    suggestions.push('Break the article into sections with H2 and H3 headings.');
    score -= 10;
  }

  let keywordDensity = 0;
  const keywords = (input.keywords ?? []).map((k) => k.toLowerCase().trim()).filter(Boolean);
  if (keywords.length > 0 && wordCount > 0) {
    const lower = text.toLowerCase();
    const hits = keywords.reduce(
      (sum, keyword) => sum + (lower.split(keyword).length - 1),
      0
    );
    keywordDensity = Number(((hits / wordCount) * 100).toFixed(2));
    if (keywordDensity === 0) {
      issues.push({ type: 'keywords', message: 'None of the target keywords appear', severity: 'error' });
      score -= 15;
    } else if (keywordDensity > 4) {
      issues.push({ type: 'keywords', message: 'Keyword density looks like stuffing', severity: 'warning' });
      score -= 10;
    }
  }

  if (!input.hasFeaturedImage) {
    issues.push({ type: 'image', message: 'No featured image', severity: 'info' });
    score -= 5;
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score: clamped,
    grade: gradeFor(clamped),
    issues,
    suggestions,
    metrics: {
      titleLength,
      descriptionLength,
      wordCount,
      headings,
      keywordDensity,
      hasFeaturedImage: Boolean(input.hasFeaturedImage),
    },
    source: 'local',
  };
}

/** Prefers the Python service and falls back to the local scorer. */
export async function analyzeSeo(input: {
  title: string;
  content: string;
  seoDescription?: string;
  keywords?: string[];
  hasFeaturedImage?: boolean;
}): Promise<SeoReport> {
  const remote: SeoAnalysis | null = await pythonService.analyzeSeo({
    title: input.title,
    content: input.content,
    keywords: input.keywords,
  });

  if (remote && typeof remote.score === 'number') {
    return {
      score: Math.max(0, Math.min(100, Math.round(remote.score))),
      grade: gradeFor(remote.score),
      issues: (remote.issues ?? []).map((issue) => ({
        type: issue.type,
        message: issue.message,
        severity: (issue.severity as SeoIssue['severity']) ?? 'info',
      })),
      suggestions: remote.suggestions ?? [],
      metrics: {
        titleLength: input.title.length,
        descriptionLength: (input.seoDescription ?? '').length,
        wordCount: Number(remote.metrics?.wordCount ?? stripTags(input.content).split(/\s+/).length),
        headings: Number(remote.metrics?.headings ?? 0),
        keywordDensity: Number(remote.metrics?.keywordDensity ?? 0),
        hasFeaturedImage: Boolean(input.hasFeaturedImage),
      },
      source: 'python-service',
    };
  }

  return localAnalyze(input);
}
