import test from 'node:test';
import assert from 'node:assert/strict';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';
import {
  buildBackupPayload,
  validateBackupJson,
  validateCorpusPackJson,
} from './backup';

test('exports and validates backup JSON via zod round-trip', () => {
  const payload = buildBackupPayload({
    userEntries: [VERIFIED_CORPUS_SEED[0]],
    bookmarks: [
      {
        id: 'bm_1',
        entryId: 'q_1_1',
        kind: 'saved',
        label: 'الفاتحة 1',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    history: [],
    quizStats: [],
    exportedAt: '2026-01-01T00:00:00.000Z',
  });
  const validated = validateBackupJson(JSON.stringify(payload));
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.equal(validated.data.app, 'ARRAB');
    assert.equal(validated.data.brand, 'MIRVA');
    assert.equal(validated.data.userEntries.length, 1);
    assert.equal(validated.data.bookmarks.length, 1);
  }
});

test('rejects corrupted backups cleanly', () => {
  const badBrand = validateBackupJson(
    JSON.stringify({ app: 'ARRAB', brand: 'WRONG', schemaVersion: 1, exportedAt: 'now' })
  );
  assert.equal(badBrand.ok, false);
  if (!badBrand.ok) {
    assert.equal(badBrand.code, 'INVALID_BACKUP_SCHEMA');
  }

  const badJson = validateBackupJson('{not-valid-json');
  assert.equal(badJson.ok, false);
  if (!badJson.ok) {
    assert.equal(badJson.code, 'INVALID_JSON');
  }
});

test('validates corpus pack JSON schema', () => {
  const pack = {
    schemaVersion: 1,
    packId: 'sample_pack',
    name: 'حزمة تجريبية',
    kind: 'quran',
    version: '1.0.0',
    entries: [VERIFIED_CORPUS_SEED[0]],
  };
  const res = validateCorpusPackJson(JSON.stringify(pack));
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.entries.length, 1);
  }
});
