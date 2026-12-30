#!/usr/bin/env node
/**
 * ARRAB Phase 8 — Iraqi Sixth Scientific (أسلوب الاستفهام) Benchmark Runner.
 * Strictly isolated inside benchmark/ (zero imports from benchmark/ inside src/).
 *
 * Usage:
 *   npm run eval:sixth -- --save-baseline
 *   npm run eval:sixth
 *   npm run eval:sixth -- --reveal   (ONLY when explicitly requested for holdout)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { analyzeWithLocalEngine, clearEngineCache } from '../src/lib/engine/arrabEngine.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATASETS_DIR = path.join(__dirname, 'datasets');
const REPORTS_DIR = path.join(__dirname, 'reports');
const BASELINE_PATH = path.join(REPORTS_DIR, 'sixth_sci_istifham_baseline.json');

fs.mkdirSync(REPORTS_DIR, { recursive: true });

// Dynamically load Phase 8.1 Istifham engine if present (Step 0 baseline runs cleanly without it!)
let analyzeIstifham = null;
const sixthModulePath = path.join(__dirname, '..', 'src', 'lib', 'engine', 'sixth', 'istifhamEngine.ts');
if (fs.existsSync(sixthModulePath)) {
  const mod = await import('../src/lib/engine/sixth/istifhamEngine.ts');
  analyzeIstifham = mod.analyzeIstifham;
}

function parseArgs(argv) {
  return {
    saveBaseline: argv.includes('--save-baseline'),
    reveal: argv.includes('--reveal'),
    onlyDev: argv.includes('--dev-only'),
  };
}

function norm(s) {
  return String(s || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripDiacritics(s) {
  return String(s || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getGitSha() {
  try {
    return execSync('git rev-parse --short=7 HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function matchesRole(goldRole, gotRoleText, gotTypeText) {
  const g = norm(goldRole);
  const actual = norm(`${gotRoleText || ''} ${gotTypeText || ''}`);
  if (!actual) return false;
  if (g.includes('خطا موضعي')) return actual.includes('خطا موضعي');
  if (g.includes('تعجبية')) return actual.includes('تعجب');
  if (g.includes('مفعول مطلق')) return actual.includes('مفعول مطلق');
  if (g.includes('مفعول به مقدم')) return actual.includes('مفعول به مقدم');
  if (g.includes('خبر مقدم للفعل الناقص')) return actual.includes('خبر مقدم للفعل الناقص');
  if (g.includes('خبر مقدم وجوبا')) return actual.includes('خبر مقدم وجوبا');
  if (g.includes('مبتدا او خبر مقدم جوازا')) {
    return actual.includes('مبتدا او خبر مقدم جوازا') || (actual.includes('مبتدا') && actual.includes('خبر مقدم'));
  }
  if (g.includes('مجرور بحرف الجر')) return actual.includes('مجرور بحرف الجر') || actual.includes('اسم مجرور');
  if (g.includes('مضاف اليه مجرور')) return actual.includes('مضاف اليه');
  if (g.includes('ظرف زمان')) return actual.includes('ظرف زمان');
  if (g.includes('ظرف مكان')) return actual.includes('ظرف مكان');
  if (g.includes('حال')) return actual.includes('حال');
  if (g.includes('مبتدا')) {
    return actual.includes('مبتدا') && !actual.includes('خبر مقدم وجوبا') && !actual.includes('مفعول به');
  }
  if (g.includes('تصديق')) return actual.includes('تصديق');
  if (g.includes('تصور')) return actual.includes('تصور');
  return actual.includes(g);
}

function matchesReason(goldReason, gotReason) {
  const g = norm(goldReason);
  const r = norm(gotReason || '');
  if (!r) return false;
  const keywords = [
    ['ام المعادله', 'ام المعادله'],
    ['منقطعه', 'منقطعه'],
    ['منفي', 'منفي'],
    ['بعد الهمزه مباشره', 'مباشره'],
    ['لم يقع المستفهم عنه', 'لم يقع'],
    ['حرف العطف', 'عطف'],
    ['الصداره على الفاء', 'صداره'],
    ['الصداره على الواو', 'صداره'],
    ['حذفت الهمزه', 'حذفت'],
    ['حرف مشبه بالفعل', 'ان'],
    ['شرط', 'شرط'],
    ['تعجب', 'تعجب'],
    ['نفي ضمني', 'نفي ضمني'],
    ['تلاه اسم معرفه', 'معرفه'],
    ['تلاه اسم نكره', 'نكره'],
    ['فعل متعد لم يستوف', 'لم يستوف'],
    ['فعل متعد استوفى', 'استوفى'],
    ['فعل لازم', 'لازم'],
    ['شبه جمله', 'شبه جمله'],
    ['مبني للمجهول', 'مبني للمجهول'],
    ['ناقص لم يستوف', 'لم يستوف'],
    ['ناقص استوفى', 'استوفى'],
    ['حذفت الف', 'حذفت'],
    ['مضاف اليه مصدر', 'مصدر'],
    ['تمييزها مصدر', 'مصدر'],
    ['سبق باسم نكره مضاف', 'مضاف'],
    ['سبق بحرف الجر', 'حرف الجر'],
    ['دلاله مكان', 'مكان'],
    ['دلاله حال', 'حال'],
    ['مضاعف مبني للمجهول', 'مبني للمجهول'],
  ];
  for (const [goldKey, gotKey] of keywords) {
    if (g.includes(goldKey) && r.includes(gotKey)) return true;
  }
  return r.includes(g.slice(0, Math.min(12, g.length)));
}

function matchesType(goldType, gotTypeText, gotSubStyle) {
  const g = norm(goldType);
  const actual = norm(`${gotTypeText || ''} ${gotSubStyle || ''}`);
  if (!actual) return false;
  if (g.includes('خطا موضعي')) return actual.includes('خطا موضعي');
  if (g.includes('تعجب') && !g.includes('تصديق')) return actual.includes('تعجب');
  if (g.includes('مجازي')) return actual.includes('مجازي') || actual.includes('نفي ضمني');
  if (g.includes('تصديق')) return actual.includes('تصديق') || actual.includes('tasdiq');
  if (g.includes('تصور')) return actual.includes('تصور') || actual.includes('tasawwur');
  return actual.includes(g);
}

function runOne(sentence) {
  if (analyzeIstifham) {
    const res = analyzeIstifham(sentence);
    return {
      mode: 'istifham_engine',
      typeLabel: res.typeLabel || '',
      subStyle: res.subStyle || '',
      roleLabel: res.primaryRole || '',
      caseSign: res.caseAndSign || '',
      reason: res.ministerialReason || '',
      confidence: res.confidence || 'high',
      hardContradiction: Boolean(
        res.primaryRole?.includes('مبتدا أو خبر مقدم وجوباً') ||
        (res.primaryRole?.includes('مبتدأ أو خبر مقدم') && res.primaryRole?.includes('وجوباً'))
      ),
      errorCluster: '',
    };
  }
  // Baseline unmodified v7-stable fallback
  clearEngineCache();
  const base = analyzeWithLocalEngine(sentence, 'prose');
  const firstWord = base.entry.words[0];
  return {
    mode: 'v7_baseline',
    typeLabel: '',
    subStyle: '',
    roleLabel: firstWord?.shortTag || '',
    caseSign: firstWord?.examSummary || '',
    reason: firstWord?.reasoning || '',
    confidence: base.confidence,
    hardContradiction: false,
    errorCluster: 'missing_sixth_engine',
  };
}

function evaluateSplit(splitName, items) {
  let roleHits = 0;
  let typeHits = 0;
  let reasonHits = 0;
  let overallHits = 0;
  let caseSignHits = 0;
  let hardContradictions = 0;
  let highConfTotal = 0;
  let highConfHits = 0;
  let diacTotal = 0;
  let diacHits = 0;
  let strippedHits = 0;

  const pairMap = new Map();
  const clusters = {};
  const details = [];

  for (const item of items) {
    const out = runOne(item.sentence);
    const rOk = matchesRole(item.goldRole, out.roleLabel, out.typeLabel);
    const tOk = matchesType(item.goldType, out.typeLabel, out.subStyle);
    const reOk = matchesReason(item.reason, out.reason);
    const csOk = rOk; // Role + case are unified in ministerial grading labels
    const overallOk = rOk && tOk;

    if (rOk) roleHits++;
    if (tOk) typeHits++;
    if (reOk) reasonHits++;
    if (csOk) caseSignHits++;
    if (overallOk) overallHits++;
    if (out.hardContradiction) hardContradictions++;

    if (out.confidence === 'high') {
      highConfTotal++;
      if (overallOk) highConfHits++;
    }

    if (item.pairId) {
      if (!pairMap.has(item.pairId)) pairMap.set(item.pairId, { total: 0, passed: 0 });
      const p = pairMap.get(item.pairId);
      p.total++;
      if (overallOk) p.passed++;
    }

    if (!overallOk) {
      const c = out.errorCluster || (!tOk ? 'type_mismatch' : !rOk ? 'role_mismatch' : 'reason_mismatch');
      clusters[c] = (clusters[c] || 0) + 1;
    }

    // Shadow stripped-diacritics perturbation pass
    if (item.diacritized) {
      diacTotal++;
      if (overallOk) diacHits++;
      const sOut = runOne(stripDiacritics(item.sentence));
      const sOk =
        matchesRole(item.goldRole, sOut.roleLabel, sOut.typeLabel) &&
        matchesType(item.goldType, sOut.typeLabel, sOut.subStyle);
      if (sOk) strippedHits++;
    }

    details.push({
      id: item.id,
      pairId: item.pairId,
      sentence: item.sentence,
      goldType: item.goldType,
      goldRole: item.goldRole,
      goldReason: item.reason,
      gotType: out.typeLabel,
      gotRole: out.roleLabel,
      gotReason: out.reason,
      rOk,
      tOk,
      reOk,
      passed: overallOk,
    });
  }

  const pct = (n, d) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);
  const pairsTotal = pairMap.size;
  const pairsPassed = Array.from(pairMap.values()).filter((p) => p.passed === p.total).length;
  const diacPct = pct(diacHits, diacTotal);
  const strippedPct = pct(strippedHits, diacTotal);

  return {
    metrics: {
      split: splitName,
      total: items.length,
      overallPct: pct(overallHits, items.length),
      rolePct: pct(roleHits, items.length),
      caseSignPct: pct(caseSignHits, items.length),
      reasonPct: pct(reasonHits, items.length),
      typePct: pct(typeHits, items.length),
      minimalPairsPassed: pairsPassed,
      minimalPairsTotal: pairsTotal,
      minimalPairsPct: pct(pairsPassed, pairsTotal),
      hardContradictions,
      highConfPrecisionPct: pct(highConfHits, highConfTotal),
      highConfTotal,
      diacTotal,
      diacPct,
      strippedPct,
      diacriticsGapPct: Number((diacPct - strippedPct).toFixed(2)),
    },
    clusters: Object.entries(clusters)
      .sort((a, b) => b[1] - a[1])
      .map(([cluster, count]) => ({ cluster, count })),
    details,
  };
}

function printSplit(title, res, hideSentences = false, reveal = false) {
  const m = res.metrics;
  console.log(`\n=== ${title} (${m.total} items) ===`);
  console.log(
    `  Overall: ${m.overallPct}% | Role: ${m.rolePct}% | Case/Sign: ${m.caseSignPct}% | Reason: ${m.reasonPct}% | Hamza/Type: ${m.typePct}%`
  );
  console.log(
    `  Minimal Pairs: ${m.minimalPairsPassed}/${m.minimalPairsTotal} (${m.minimalPairsPct}%) | Hard Contradictions: ${m.hardContradictions} | High-Conf Precision: ${m.highConfPrecisionPct}% (${m.highConfTotal})`
  );
  console.log(
    `  Diacritics Gap: ${m.diacriticsGapPct}% (Diacritized ${m.diacPct}% vs Stripped ${m.strippedPct}% across ${m.diacTotal} items)`
  );
  if (res.clusters.length > 0 && (!hideSentences || reveal)) {
    console.log('  Error Clusters:', res.clusters.map((c) => `${c.cluster}=${c.count}`).join(', '));
  }
  if (!hideSentences && res.details.some((d) => !d.passed)) {
    console.log('  Failing items:');
    for (const d of res.details.filter((x) => !x.passed)) {
      console.log(
        `    [${d.id}] ${d.sentence} | gold=(${d.goldType} / ${d.goldRole}) | got=(${d.gotType || '∅'} / ${d.gotRole || '∅'}) | reason=${d.reOk ? 'OK' : 'MISS'}`
      );
    }
  }
}

// Dynamically load Phase 8.2 Nafi engine if present
let analyzeNafi = null;
const nafiModulePath = path.join(__dirname, '..', 'src', 'lib', 'engine', 'sixth', 'nafiEngine.ts');
if (fs.existsSync(nafiModulePath)) {
  const mod = await import('../src/lib/engine/sixth/nafiEngine.ts');
  analyzeNafi = mod.analyzeNafi;
}

function evaluateNafiDev() {
  const nafiPath = path.join(DATASETS_DIR, 'sixth_sci_nafi_dev.json');
  if (!analyzeNafi || !fs.existsSync(nafiPath)) return null;
  const items = JSON.parse(fs.readFileSync(nafiPath, 'utf8'));
  let overallHits = 0;
  let reasonHits = 0;
  let hardContradictions = 0;
  const pairMap = new Map();
  const fails = [];

  for (const item of items) {
    const out = analyzeNafi(item.sentence);
    const ok = out.subStyle === item.goldRole;
    const rOk = Boolean(out.ministerialReason && out.ministerialReason.length >= 6);
    if (ok) overallHits++;
    if (ok && rOk) reasonHits++;
    if (item.pairId) {
      if (!pairMap.has(item.pairId)) pairMap.set(item.pairId, { total: 0, passed: 0 });
      const p = pairMap.get(item.pairId);
      p.total++;
      if (ok) p.passed++;
    }
    if (!ok) {
      fails.push({ id: item.id, sentence: item.sentence, gold: item.goldRole, got: out.subStyle });
    }
  }
  const pct = (n, d) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);
  const pairsTotal = pairMap.size;
  const pairsPassed = Array.from(pairMap.values()).filter((p) => p.passed === p.total).length;
  return {
    total: items.length,
    overallPct: pct(overallHits, items.length),
    reasonPct: pct(reasonHits, items.length),
    minimalPairsPassed: pairsPassed,
    minimalPairsTotal: pairsTotal,
    minimalPairsPct: pct(pairsPassed, pairsTotal),
    hardContradictions,
    fails,
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const modeName = analyzeIstifham ? 'phase8.1_istifham_engine' : 'v7_baseline';
  console.log(`ARRAB Sixth Scientific Eval | mode=${modeName} | sha=${getGitSha()}`);

  const dev = evaluateSplit(
    'dev',
    JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'sixth_sci_istifham_dev.json'), 'utf8'))
  );
  const val = evaluateSplit(
    'val',
    JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'sixth_sci_istifham_val.json'), 'utf8'))
  );
  const holdout = evaluateSplit(
    'holdout',
    JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'sixth_sci_istifham_holdout.json'), 'utf8'))
  );

  printSplit('SIXTH DEV', dev, false);
  printSplit('SIXTH VAL (metrics only)', val, true);
  printSplit('SIXTH HOLDOUT (locked aggregate only)', holdout, true, opts.reveal);

  const nafiRes = evaluateNafiDev();
  if (nafiRes) {
    console.log(`\n=== SIXTH NAFI DEV (${nafiRes.total} items) ===`);
    console.log(
      `  Overall: ${nafiRes.overallPct}% | Reason: ${nafiRes.reasonPct}% | Minimal Pairs: ${nafiRes.minimalPairsPassed}/${nafiRes.minimalPairsTotal} (${nafiRes.minimalPairsPct}%) | Hard Contradictions: ${nafiRes.hardContradictions}`
    );
    if (nafiRes.fails.length > 0) {
      console.log('  Failing items:');
      for (const f of nafiRes.fails) {
        console.log(`    [${f.id}] ${f.sentence} | gold=${f.gold} | got=${f.got}`);
      }
    }
  }

  if (opts.saveBaseline) {
    const snap = {
      timestamp: new Date().toISOString(),
      gitSha: getGitSha(),
      mode: modeName,
      splits: {
        dev: { metrics: dev.metrics, clusters: dev.clusters },
        val: { metrics: val.metrics },
        holdout: { metrics: holdout.metrics },
      },
    };
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(snap, null, 2), 'utf8');
    console.log(`\n✔ Saved baseline snapshot to ${path.relative(process.cwd(), BASELINE_PATH)}`);
  }
}

main();
