/**
 * Slug + text helpers shared by posts, pages and categories.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180);
}

/** Approximate reading time in minutes (200 wpm, code blocks count as words). */
export function readingTimeMinutes(html: string): number {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .trim();
  if (!text) return 0;
  const words = text.split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export function plainTextExcerpt(html: string, maxLength = 200): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}

/**
 * Appends -2, -3, ... until the slug is free.
 * `exists` is injected so this stays testable without a database.
 */
export async function uniqueSlug(
  base: string,
  exists: (candidate: string) => Promise<boolean>
): Promise<string> {
  const root = base || 'untitled';
  let candidate = root;
  let counter = 1;
  // Bounded loop: never spin forever on a pathological table.
  while (await exists(candidate)) {
    counter += 1;
    candidate = `${root}-${counter}`;
    if (counter > 100) {
      candidate = `${root}-${Date.now()}`;
      break;
    }
  }
  return candidate;
}
