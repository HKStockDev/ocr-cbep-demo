/** Extract model-number-like candidates from OCR text. */
export function extractModelCandidates(rawText: string): string[] {
  const normalized = rawText.replace(/\r/g, "\n");
  const lines = normalized
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const candidates = new Set<string>();

  const patterns = [
    /\b(?:model|mdl|mod\.?|p\/n|pn|part\s*no\.?|sku)[:\s#-]*([A-Z0-9][A-Z0-9\-/.]{2,24})\b/gi,
    /\b(SM-[A-Z0-9]{4,12})\b/gi,
    /\b(A\d{4})\b/g,
    /\b([A-Z]{1,4}[-]?\d{3,6}[A-Z0-9\-]{0,8})\b/g,
  ];

  for (const line of lines) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(line)) !== null) {
        const value = (match[1] || match[0]).trim().toUpperCase();
        if (value.length >= 3 && /[A-Z]/.test(value) && /\d/.test(value)) {
          candidates.add(value);
        }
      }
    }
  }

  // Also add short alphanumeric tokens from each line
  for (const line of lines) {
    const tokens = line.split(/[\s,;|]+/).map((t) => t.replace(/[^A-Za-z0-9\-/.]/g, ""));
    for (const token of tokens) {
      const upper = token.toUpperCase();
      if (
        upper.length >= 4 &&
        upper.length <= 24 &&
        /[A-Z]/.test(upper) &&
        /\d/.test(upper) &&
        !/^(MODEL|SERIAL|IMEI|FCC|IC)$/.test(upper)
      ) {
        candidates.add(upper);
      }
    }
  }

  return Array.from(candidates).slice(0, 12);
}

export function normalizeModelQuery(q: string): string {
  return q.trim().toUpperCase().replace(/\s+/g, "");
}
