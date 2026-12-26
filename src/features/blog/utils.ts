export type BlogHeading = {
  id: string;
  text: string;
  level: 2 | 3;
};

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function estimateReadingMinutes(markdown: string): number {
  const words = markdown
    .replace(/[#*_`>\-\[\]()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function extractMarkdownHeadings(markdown: string): BlogHeading[] {
  const headings: BlogHeading[] = [];
  const lines = markdown.split(/\r?\n/);
  for (const line of lines) {
    const match = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (!match) continue;
    const hashes = match[1] ?? "##";
    const text = (match[2] ?? "").trim();
    if (!text) continue;
    headings.push({
      id: slugifyHeading(text),
      text,
      level: hashes.length === 3 ? 3 : 2,
    });
  }
  return headings;
}

/**
 * Lapisan sanitasi awal sebelum react-markdown + rehype-sanitize (tanpa rehype-raw).
 * Menghapus tag berbahaya (<script>, <iframe>, <style>), handler event (on*=), dan skema javascript:.
 */
export function sanitizeMarkdownSource(markdown: string): string {
  return markdown
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}
