"use client";

import { useMemo, useState } from "react";
import { createWorker } from "tesseract.js";
import { extractModelCandidates } from "@/lib/model-parse";

type Props = {
  onCandidates: (candidates: string[], rawText: string) => void;
};

export function ImageOcrUpload({ onCandidates }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [rawText, setRawText] = useState("");

  const progressLabel = useMemo(() => Math.round(progress * 100), [progress]);

  async function onFileChange(file: File | null) {
    setError(null);
    setRawText("");
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (photo of the model label).");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);
    setBusy(true);
    setProgress(0);

    try {
      const worker = await createWorker("eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            setProgress(m.progress);
          }
        },
      });

      const { data } = await worker.recognize(file);
      await worker.terminate();

      const text = data.text || "";
      setRawText(text);
      const candidates = extractModelCandidates(text);
      onCandidates(candidates, text);
    } catch (e) {
      console.error(e);
      setError("OCR failed. Try a clearer photo or use manual search.");
      onCandidates([], "");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="card flex cursor-pointer flex-col items-center gap-3 border-dashed py-8 text-center">
        <span className="text-lg font-semibold">Take photo / upload label</span>
        <span className="text-sm text-warehouse-muted">
          Opens camera on phone via file upload (capture)
        </span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          disabled={busy}
          onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
        />
        <span className="btn-primary pointer-events-none">Choose image</span>
      </label>

      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Selected label" className="max-h-56 w-full rounded-xl object-contain" />
      )}

      {busy && (
        <div className="card">
          <p className="mb-2 text-sm">Running local OCR (Tesseract.js)… {progressLabel}%</p>
          <div className="h-2 overflow-hidden rounded bg-warehouse-border">
            <div
              className="h-full bg-warehouse-accent transition-all"
              style={{ width: `${progressLabel}%` }}
            />
          </div>
        </div>
      )}

      {error && <p className="text-sm text-warehouse-danger">{error}</p>}

      {rawText && !busy && (
        <details className="card text-sm text-warehouse-muted">
          <summary className="cursor-pointer font-semibold text-warehouse-text">
            Raw OCR text
          </summary>
          <pre className="mt-2 whitespace-pre-wrap text-xs">{rawText}</pre>
        </details>
      )}
    </div>
  );
}
