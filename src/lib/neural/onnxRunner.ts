/**
 * ARRAB Phase 7 — Lazy On-Device ONNX Runtime Web Adapter.
 *
 * Dynamically imports `onnxruntime-web` ONLY when an installed pack is active.
 * Uses WASM execution provider with single-threaded safe fallback when
 * SharedArrayBuffer / crossOriginIsolated is unavailable in Capacitor WebView.
 */

import { loadInstalledModelBlobs, type InstalledNeuralPackMeta } from './modelStore';
import { WordPieceTokenizer } from './wordpieceTokenizer';

export interface NeuralTokenPrediction {
  wordIndex: number;
  surface: string;
  posLabel: string;
  caseLabel: string;
  depLabel: string;
  headIndex: number;
  confidence: number;
}

interface ActiveOrtSession {
  modelId: string;
  meta: InstalledNeuralPackMeta;
  tokenizer: WordPieceTokenizer;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ort: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  session: any;
}

let activeSession: ActiveOrtSession | null = null;

export function resetOnnxSession(): void {
  activeSession = null;
}

function softmaxTop(logits: Float32Array, offset: number, size: number): { idx: number; prob: number } {
  let maxVal = -Infinity;
  let bestIdx = 0;
  for (let i = 0; i < size; i++) {
    const v = logits[offset + i];
    if (v > maxVal) {
      maxVal = v;
      bestIdx = i;
    }
  }
  let sumExp = 0;
  for (let i = 0; i < size; i++) {
    sumExp += Math.exp(logits[offset + i] - maxVal);
  }
  const prob = sumExp > 0 ? 1 / sumExp : 0;
  return { idx: bestIdx, prob };
}

async function ensureSessionLoaded(): Promise<ActiveOrtSession | null> {
  const loaded = await loadInstalledModelBlobs();
  if (!loaded) {
    activeSession = null;
    return null;
  }
  if (activeSession && activeSession.modelId === loaded.meta.manifest.modelId) {
    return activeSession;
  }

  // Lazy dynamic import of lightweight CPU-WASM build (avoids 29.5 MB WebGPU/JSEP WASM bloat)
  const ort = await import('onnxruntime-web/wasm');
  if (ort.env?.wasm) {
    ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? 2 : 1;
    ort.env.wasm.proxy = false;
  }

  const session = await ort.InferenceSession.create(new Uint8Array(loaded.modelBuffer), {
    executionProviders: ['wasm'],
  });

  const tokenizer = new WordPieceTokenizer(loaded.vocabText);
  activeSession = {
    modelId: loaded.meta.manifest.modelId,
    meta: loaded.meta,
    tokenizer,
    ort,
    session,
  };
  return activeSession;
}

/**
 * Runs on-device ONNX inference for an array of Arabic surface words.
 * Catches OOM / timeout / missing-model errors gracefully and returns null
 * so the app always falls back transparently to the Phase 7 rule engine.
 */
export async function runOnDeviceNeuralParser(
  words: string[],
  timeoutMs = 6000
): Promise<NeuralTokenPrediction[] | null> {
  if (words.length === 0) return null;

  try {
    const ctx = await ensureSessionLoaded();
    if (!ctx) return null;

    const { manifest } = ctx.meta;
    const encoding = ctx.tokenizer.encodeWords(words, manifest.maxSeqLen);
    const seqLen = encoding.inputIds.length;

    const feeds: Record<string, unknown> = {
      [manifest.inputNames.inputIds]: new ctx.ort.Tensor('int64', encoding.inputIds, [1, seqLen]),
      [manifest.inputNames.attentionMask]: new ctx.ort.Tensor('int64', encoding.attentionMask, [1, seqLen]),
    };
    if (manifest.inputNames.tokenTypeIds) {
      feeds[manifest.inputNames.tokenTypeIds] = new ctx.ort.Tensor(
        'int64',
        encoding.tokenTypeIds,
        [1, seqLen]
      );
    }

    const runPromise = ctx.session.run(feeds);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('ONNX inference timeout')), timeoutMs)
    );

    const outputs = (await Promise.race([runPromise, timeoutPromise])) as Record<
      string,
      { data: Float32Array; dims: number[] }
    >;

    const posLogits = outputs.pos_logits?.data;
    const caseLogits = outputs.case_logits?.data;
    const depLogits = outputs.dep_logits?.data;
    if (!posLogits || !caseLogits || !depLogits) return null;

    const numPos = manifest.posLabels.length;
    const numCase = manifest.caseLabels.length;
    const numDep = manifest.depLabels.length;

    const preds: NeuralTokenPrediction[] = [];
    for (let wIdx = 0; wIdx < words.length; wIdx++) {
      const subIdx = encoding.wordToFirstSubwordIndex[wIdx];
      if (subIdx < 0 || subIdx >= seqLen) continue;

      const posTop = softmaxTop(posLogits, subIdx * numPos, numPos);
      const caseTop = softmaxTop(caseLogits, subIdx * numCase, numCase);
      const depTop = softmaxTop(depLogits, subIdx * numDep, numDep);

      preds.push({
        wordIndex: wIdx,
        surface: words[wIdx],
        posLabel: manifest.posLabels[posTop.idx] || 'NOUN',
        caseLabel: manifest.caseLabels[caseTop.idx] || 'INDEC',
        depLabel: manifest.depLabels[depTop.idx] || 'dep',
        headIndex: Math.max(0, wIdx - 1),
        confidence: (posTop.prob + caseTop.prob + depTop.prob) / 3,
      });
    }

    return preds;
  } catch {
    return null;
  }
}
