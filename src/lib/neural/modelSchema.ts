/**
 * ARRAB Phase 7 — On-Device ONNX Pack Manifest Contract & Strict Validator.
 * Supports AraBERT / CAMeLBERT multi-task token-classification + dependency heads.
 */

export interface NeuralModelManifest {
  modelId: string;
  version: string;
  displayName: string;
  license: string;
  attribution: string;
  sizeBytes: number;
  sha256: string;
  modelUrl: string;
  vocabUrl: string;
  labelsUrl: string;
  maxSeqLen: number;
  inputNames: {
    inputIds: string;
    attentionMask: string;
    tokenTypeIds?: string;
  };
  posLabels: string[];
  caseLabels: string[];
  depLabels: string[];
  architecture: 'bert-wordpiece-token-head';
}

export type ManifestValidationResult =
  | { ok: true; manifest: NeuralModelManifest }
  | { ok: false; error: string };

const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;

function isValidHttpsUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.length > 0 && val.every((x) => typeof x === 'string' && x.trim().length > 0);
}

/**
 * Strictly validates an ONNX neural pack manifest before download or import.
 * Rejects non-HTTPS URLs, invalid SHA-256 hashes, unsupported architectures, or empty label maps.
 */
export function validateNeuralManifest(raw: unknown): ManifestValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Manifest must be a JSON object.' };
  }
  const m = raw as Record<string, unknown>;

  if (typeof m.modelId !== 'string' || !m.modelId.trim()) {
    return { ok: false, error: 'Missing or invalid modelId.' };
  }
  if (typeof m.version !== 'string' || !m.version.trim()) {
    return { ok: false, error: 'Missing or invalid version.' };
  }
  if (typeof m.displayName !== 'string' || !m.displayName.trim()) {
    return { ok: false, error: 'Missing or invalid displayName.' };
  }
  if (typeof m.license !== 'string' || !m.license.trim()) {
    return { ok: false, error: 'Missing or invalid license.' };
  }
  if (typeof m.attribution !== 'string' || !m.attribution.trim()) {
    return { ok: false, error: 'Missing or invalid attribution.' };
  }
  if (typeof m.sizeBytes !== 'number' || !Number.isFinite(m.sizeBytes) || m.sizeBytes <= 0) {
    return { ok: false, error: 'sizeBytes must be a positive number.' };
  }
  if (typeof m.sha256 !== 'string' || !SHA256_HEX_RE.test(m.sha256.trim())) {
    return { ok: false, error: 'sha256 must be a valid 64-character hex digest.' };
  }
  if (!isValidHttpsUrl(m.modelUrl)) {
    return { ok: false, error: 'modelUrl must be a valid HTTPS URL.' };
  }
  if (!isValidHttpsUrl(m.vocabUrl)) {
    return { ok: false, error: 'vocabUrl must be a valid HTTPS URL.' };
  }
  if (!isValidHttpsUrl(m.labelsUrl)) {
    return { ok: false, error: 'labelsUrl must be a valid HTTPS URL.' };
  }
  if (
    typeof m.maxSeqLen !== 'number' ||
    !Number.isInteger(m.maxSeqLen) ||
    m.maxSeqLen < 32 ||
    m.maxSeqLen > 512
  ) {
    return { ok: false, error: 'maxSeqLen must be an integer between 32 and 512.' };
  }
  if (m.architecture !== 'bert-wordpiece-token-head') {
    return { ok: false, error: 'Unsupported architecture (expected bert-wordpiece-token-head).' };
  }
  if (!m.inputNames || typeof m.inputNames !== 'object') {
    return { ok: false, error: 'Missing inputNames mapping.' };
  }
  const inp = m.inputNames as Record<string, unknown>;
  if (typeof inp.inputIds !== 'string' || typeof inp.attentionMask !== 'string') {
    return { ok: false, error: 'inputNames.inputIds and inputNames.attentionMask are required.' };
  }
  if (!isStringArray(m.posLabels)) {
    return { ok: false, error: 'posLabels must be a non-empty string array.' };
  }
  if (!isStringArray(m.caseLabels)) {
    return { ok: false, error: 'caseLabels must be a non-empty string array.' };
  }
  if (!isStringArray(m.depLabels)) {
    return { ok: false, error: 'depLabels must be a non-empty string array.' };
  }

  return {
    ok: true,
    manifest: {
      modelId: m.modelId.trim(),
      version: m.version.trim(),
      displayName: m.displayName.trim(),
      license: m.license.trim(),
      attribution: m.attribution.trim(),
      sizeBytes: m.sizeBytes,
      sha256: m.sha256.trim().toLowerCase(),
      modelUrl: m.modelUrl,
      vocabUrl: m.vocabUrl,
      labelsUrl: m.labelsUrl,
      maxSeqLen: m.maxSeqLen,
      inputNames: {
        inputIds: inp.inputIds,
        attentionMask: inp.attentionMask,
        tokenTypeIds: typeof inp.tokenTypeIds === 'string' ? inp.tokenTypeIds : undefined,
      },
      posLabels: m.posLabels,
      caseLabels: m.caseLabels,
      depLabels: m.depLabels,
      architecture: 'bert-wordpiece-token-head',
    },
  };
}
