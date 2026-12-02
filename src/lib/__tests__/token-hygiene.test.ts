// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Token hygiene: components must use the monochrome design tokens only.
 * Validates: Requirements 16.2, 33.4
 */

const SRC = join(process.cwd(), "src");

function collectTsx(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === ".next") continue;
      out.push(...collectTsx(full));
    } else if (name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

const FORBIDDEN: ReadonlyArray<{ name: string; re: RegExp }> = [
  { name: "hex color", re: /#[0-9a-fA-F]{3,8}\b/ },
  { name: "rgb/rgba/hsl color", re: /\b(?:rgba?|hsla?)\(/ },
  {
    name: "tailwind palette color",
    re: /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|divide|shadow)-(?:zinc|slate|gray|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
  },
  { name: "gradient", re: /gradient/i },
  { name: "shadow utility", re: /\bshadow-/ },
  { name: "dark: variant", re: /\bdark:/ },
  { name: "status color class", re: /\b(?:bg|text|border)-status-/ },
  { name: "danger color class", re: /\b(?:bg|text|border)-danger\b/ },
  { name: "accent color class", re: /\b(?:bg|text|border)-(?:accent|on-accent)\b/ },
];

describe("token hygiene (src/**/*.tsx)", () => {
  const files = collectTsx(SRC);

  it("finds tsx files to scan", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const { name, re } of FORBIDDEN) {
    it(`has no ${name}`, () => {
      const hits: string[] = [];
      for (const file of files) {
        const lines = readFileSync(file, "utf8").split(/\r?\n/);
        lines.forEach((line, i) => {
          // Next.js viewport themeColor renders a <meta> tag and needs literal colors.
          if (/^\s*themeColor\s*:/.test(line)) return;
          if (re.test(line)) {
            hits.push(`${relative(process.cwd(), file)}:${i + 1}: ${line.trim()}`);
          }
        });
      }
      expect(hits).toEqual([]);
    });
  }
});
