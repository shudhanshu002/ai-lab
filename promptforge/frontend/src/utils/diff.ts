import type { EnhanceResponse, PromptVariation } from "../types/prompt";

export interface DiffSegment {
  type: "same" | "added" | "removed";
  text: string;
}

const TOKEN_SPLIT_RE = /(\s+)/;

/**
 * Computes a readable word-level diff between the original rough prompt and
 * the enhanced prompt. Falls back to a clean block diff on very large texts.
 */
export function computeWordDiff(original: string, enhanced: string): DiffSegment[] {
  const a = original.split(TOKEN_SPLIT_RE).filter((t) => t.length > 0);
  const b = enhanced.split(TOKEN_SPLIT_RE).filter((t) => t.length > 0);

  if (a.length * b.length > 180_000) {
    return [
      { type: "removed", text: original },
      { type: "added", text: `\n\n${enhanced}` },
    ];
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: "same", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: "removed", text: a[i] });
      i++;
    } else {
      raw.push({ type: "added", text: b[j] });
      j++;
    }
  }
  while (i < m) {
    raw.push({ type: "removed", text: a[i++] });
  }
  while (j < n) {
    raw.push({ type: "added", text: b[j++] });
  }

  // Merge adjacent segments of the same type for clean rendering.
  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === seg.type) {
      prev.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

export function applyVariables(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(
    /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
    (fullMatch, key: string) => {
      const replacement = values[key]?.trim();
      return replacement ? replacement : fullMatch;
    },
  );
}

export function exportVariationMarkdown(
  response: EnhanceResponse,
  variation: PromptVariation,
  resolvedPrompt: string,
): string {
  return [
    `# PromptForge Export — ${variation.title}`,
    "",
    `- **Category:** ${response.category}`,
    `- **Target Model:** ${response.target_model}`,
    `- **Tone:** ${response.tone}`,
    `- **Detail:** ${response.detail_level}`,
    `- **Format:** ${response.output_format}`,
    `- **Strategy:** ${variation.strategy}`,
    `- **Overall Score:** ${variation.quality_score.overall}/100`,
    "",
    "## Original Prompt",
    "```text",
    response.original_prompt,
    "```",
    "",
    "## Enhanced Prompt",
    "```text",
    resolvedPrompt,
    "```",
    "",
    "## Improvement Rationale",
    variation.rationale,
    "",
    "## Techniques Applied",
    ...variation.techniques_applied.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

export function triggerDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
