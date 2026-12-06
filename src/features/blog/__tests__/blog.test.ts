import { describe, expect, it } from "vitest";
import {
  estimateReadingMinutes,
  extractMarkdownHeadings,
  sanitizeMarkdownSource,
} from "../utils";

describe("Blog markdown sanitization, reading time, and TOC extraction", () => {
  it("strips script tags, event handlers, and javascript: links (XSS defense)", () => {
    const hostile =
      '## Aman\n<script>alert("xss")</script><img src=x onerror="alert(1)" />[klik](javascript:alert(2))';
    const cleaned = sanitizeMarkdownSource(hostile);
    expect(cleaned).not.toContain("<script");
    expect(cleaned).not.toContain("onerror=");
    expect(cleaned).not.toContain("javascript:");
    expect(cleaned).toContain("## Aman");
  });

  it("calculates reading time and extracts h2/h3 headings for TOC", () => {
    const md = "## Judul Pertama\n\n" + "kata ".repeat(250) + "\n### Sub Judul";
    expect(estimateReadingMinutes(md)).toBe(2);
    const headings = extractMarkdownHeadings(md);
    expect(headings).toEqual([
      { id: "judul-pertama", text: "Judul Pertama", level: 2 },
      { id: "sub-judul", text: "Sub Judul", level: 3 },
    ]);
  });
});
