/**
 * ARRAB Phase 7 — Optional ONNX Pack Storage Manager.
 *
 * Uses the Web Cache API ('arrab-onnx-packs-v1') for large 40-150 MB model blobs
 * (avoids IndexedDB structured-clone RAM spikes on Android WebView) and keeps
 * lightweight pack metadata in localStorage.
 */

import { validateNeuralManifest, type NeuralModelManifest } from './modelSchema';

const CACHE_NAME = 'arrab-onnx-packs-v1';
const META_KEY = 'arrab-neural-pack-meta-v1';
const MODEL_CACHE_URL = '/__arrab_neural__/model.onnx';
const VOCAB_CACHE_URL = '/__arrab_neural__/vocab.txt';

export interface InstalledNeuralPackMeta {
  manifest: NeuralModelManifest;
  installedAt: string;
  enabled: boolean;
}

export interface DownloadProgress {
  stage: 'manifest' | 'vocab' | 'model' | 'verify' | 'saving';
  percent: number;
}

export function getInstalledNeuralMeta(): InstalledNeuralPackMeta | null {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InstalledNeuralPackMeta;
    const valid = validateNeuralManifest(parsed?.manifest);
    if (!valid.ok) return null;
    return {
      manifest: valid.manifest,
      installedAt: parsed.installedAt || new Date().toISOString(),
      enabled: Boolean(parsed.enabled),
    };
  } catch {
    return null;
  }
}

export function setNeuralPackEnabled(enabled: boolean): InstalledNeuralPackMeta | null {
  const current = getInstalledNeuralMeta();
  if (!current) return null;
  const updated: InstalledNeuralPackMeta = { ...current, enabled };
  localStorage.setItem(META_KEY, JSON.stringify(updated));
  return updated;
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function fetchWithProgress(
  url: string,
  signal: AbortSignal | undefined,
  onFraction?: (frac: number) => void
): Promise<ArrayBuffer> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);

  const total = Number(res.headers.get('content-length') || 0);
  if (!res.body || total <= 0) {
    const buf = await res.arrayBuffer();
    onFraction?.(1);
    return buf;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      onFraction?.(Math.min(1, received / total));
    }
  }

  const combined = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return combined.buffer;
}

/**
 * Downloads a verified HTTPS ONNX pack manifest + vocab + model, checks SHA-256,
 * and persists binary blobs to the Cache API for offline inference.
 */
export async function installNeuralPackFromManifestUrl(
  manifestUrl: string,
  options?: {
    signal?: AbortSignal;
    onProgress?: (p: DownloadProgress) => void;
  }
): Promise<InstalledNeuralPackMeta> {
  const cleanUrl = manifestUrl.trim();
  if (!cleanUrl.startsWith('https://')) {
    throw new Error('Manifest URL must start with https://');
  }

  options?.onProgress?.({ stage: 'manifest', percent: 5 });
  const manifestRes = await fetch(cleanUrl, { signal: options?.signal });
  if (!manifestRes.ok) throw new Error(`HTTP ${manifestRes.status} fetching manifest`);
  const manifestJson: unknown = await manifestRes.json();
  const validated = validateNeuralManifest(manifestJson);
  if (!validated.ok) throw new Error(validated.error);
  const manifest = validated.manifest;

  options?.onProgress?.({ stage: 'vocab', percent: 12 });
  const vocabRes = await fetch(manifest.vocabUrl, { signal: options?.signal });
  if (!vocabRes.ok) throw new Error(`HTTP ${vocabRes.status} fetching vocab.txt`);
  const vocabText = await vocabRes.text();

  options?.onProgress?.({ stage: 'model', percent: 15 });
  const modelBuffer = await fetchWithProgress(manifest.modelUrl, options?.signal, (f) => {
    options?.onProgress?.({ stage: 'model', percent: 15 + Math.round(f * 75) });
  });

  options?.onProgress?.({ stage: 'verify', percent: 92 });
  const actualHash = await computeSha256Hex(modelBuffer);
  if (actualHash !== manifest.sha256) {
    throw new Error(`SHA-256 mismatch (expected ${manifest.sha256.slice(0, 12)}…, got ${actualHash.slice(0, 12)}…)`);
  }

  options?.onProgress?.({ stage: 'saving', percent: 96 });
  await savePackBlobs(manifest, modelBuffer, vocabText);
  const meta: InstalledNeuralPackMeta = {
    manifest,
    installedAt: new Date().toISOString(),
    enabled: true,
  };
  localStorage.setItem(META_KEY, JSON.stringify(meta));
  options?.onProgress?.({ stage: 'saving', percent: 100 });
  return meta;
}

/**
 * Installs a local ONNX pack from user-selected files (manifest.json + model.onnx + vocab.txt).
 */
export async function installNeuralPackFromLocalFiles(files: {
  manifestJson: string;
  modelBuffer: ArrayBuffer;
  vocabText: string;
}): Promise<InstalledNeuralPackMeta> {
  const parsed: unknown = JSON.parse(files.manifestJson);
  const validated = validateNeuralManifest(parsed);
  if (!validated.ok) throw new Error(validated.error);
  const manifest = validated.manifest;

  const actualHash = await computeSha256Hex(files.modelBuffer);
  if (actualHash !== manifest.sha256) {
    throw new Error(`SHA-256 mismatch on local model file.`);
  }

  await savePackBlobs(manifest, files.modelBuffer, files.vocabText);
  const meta: InstalledNeuralPackMeta = {
    manifest,
    installedAt: new Date().toISOString(),
    enabled: true,
  };
  localStorage.setItem(META_KEY, JSON.stringify(meta));
  return meta;
}

async function savePackBlobs(
  manifest: NeuralModelManifest,
  modelBuffer: ArrayBuffer,
  vocabText: string
): Promise<void> {
  if (typeof caches === 'undefined') {
    throw new Error('Browser Cache API is unavailable in this environment.');
  }
  const cache = await caches.open(CACHE_NAME);
  await cache.put(
    MODEL_CACHE_URL,
    new Response(modelBuffer, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Arrab-Model-Id': manifest.modelId,
      },
    })
  );
  await cache.put(
    VOCAB_CACHE_URL,
    new Response(vocabText, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  );
}

export async function loadInstalledModelBlobs(): Promise<{
  meta: InstalledNeuralPackMeta;
  modelBuffer: ArrayBuffer;
  vocabText: string;
} | null> {
  const meta = getInstalledNeuralMeta();
  if (!meta || !meta.enabled || typeof caches === 'undefined') return null;

  const cache = await caches.open(CACHE_NAME);
  const [modelRes, vocabRes] = await Promise.all([
    cache.match(MODEL_CACHE_URL),
    cache.match(VOCAB_CACHE_URL),
  ]);
  if (!modelRes || !vocabRes) return null;

  const [modelBuffer, vocabText] = await Promise.all([
    modelRes.arrayBuffer(),
    vocabRes.text(),
  ]);
  return { meta, modelBuffer, vocabText };
}

export async function deleteInstalledNeuralPack(): Promise<void> {
  localStorage.removeItem(META_KEY);
  if (typeof caches !== 'undefined') {
    await caches.delete(CACHE_NAME).catch(() => {});
  }
}
