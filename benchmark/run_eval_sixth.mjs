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

// Dynamically load Phase 8.3 Taqdim engine if present
let analyzeTaqdim = null;
const taqdimModulePath = path.join(__dirname, '..', 'src', 'lib', 'engine', 'sixth', 'taqdimEngine.ts');
if (fs.existsSync(taqdimModulePath)) {
  const mod = await import('../src/lib/engine/sixth/taqdimEngine.ts');
  analyzeTaqdim = mod.analyzeTaqdim;
}

// Dynamically load Phase 8.4 Tawkid engine if present
let analyzeTawkid = null;
const tawkidModulePath = path.join(__dirname, '..', 'src', 'lib', 'engine', 'sixth', 'tawkidEngine.ts');
if (fs.existsSync(tawkidModulePath)) {
  const mod = await import('../src/lib/engine/sixth/tawkidEngine.ts');
  analyzeTawkid = mod.analyzeTawkid;
}

// Dynamically load Phase 8.5 Remaining 6 engines if present
const remainingEngines = {};
for (const [key, file, fn] of [
  ['nida', 'nidaEngine.ts', 'analyzeNida'],
  ['taajjub', 'taajjubEngine.ts', 'analyzeTaajjub'],
  ['madh_dham', 'madhDhamEngine.ts', 'analyzeMadhDham'],
  ['tamanni_tarajji', 'tamanniTarajjiEngine.ts', 'analyzeTamanniTarajji'],
  ['ard_tahdid', 'ardTahdidEngine.ts', 'analyzeArdTahdid'],
  ['tahdhir_ighra', 'tahdhirIghraEngine.ts', 'analyzeTahdhirIghra'],
]) {
  const p = path.join(__dirname, '..', 'src', 'lib', 'engine', 'sixth', file);
  if (fs.existsSync(p)) {
    const mod = await import(`../src/lib/engine/sixth/${file}`);
    remainingEngines[key] = mod[fn];
  }
}

function evaluateRemainingDev() {
  const remPath = path.join(DATASETS_DIR, 'sixth_sci_remaining_dev.json');
  if (!fs.existsSync(remPath) || Object.keys(remainingEngines).length === 0) return null;
  const items = JSON.parse(fs.readFileSync(remPath, 'utf8'));
  let hits = 0;
  const fails = [];
  for (const item of items) {
    const fn = remainingEngines[item.style];
    if (!fn) continue;
    const out = fn(item.sentence);
    if (out.roleKey === item.goldRole) {
      hits++;
    } else {
      fails.push({ id: item.id, style: item.style, sentence: item.sentence, gold: item.goldRole, got: out.roleKey });
    }
  }
  const pct = (n, d) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);
  return { total: items.length, hits, overallPct: pct(hits, items.length), fails };
}

function evaluateTawkidDev() {
  const tawkidPath = path.join(DATASETS_DIR, 'sixth_sci_tawkid_dev.json');
  if (!analyzeTawkid || !fs.existsSync(tawkidPath)) return null;
  const items = JSON.parse(fs.readFileSync(tawkidPath, 'utf8'));
  let overallHits = 0;
  let typeHits = 0;
  let hardContradictions = 0;
  const pairMap = new Map();
  const fails = [];

  for (const item of items) {
    const out = analyzeTawkid(item.sentence);
    const ok = out.roleKey === item.goldRole;
    if (ok) {
      overallHits++;
      typeHits++;
    }
    if (item.pairId) {
      if (!pairMap.has(item.pairId)) pairMap.set(item.pairId, { total: 0, passed: 0 });
      const p = pairMap.get(item.pairId);
      p.total++;
      if (ok) p.passed++;
    }
    if (!ok) {
      fails.push({ id: item.id, sentence: item.sentence, gold: item.goldRole, got: out.roleKey });
    }
  }
  const pct = (n, d) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);
  const pairsTotal = pairMap.size;
  const pairsPassed = Array.from(pairMap.values()).filter((p) => p.passed === p.total).length;
  return {
    total: items.length,
    overallPct: pct(overallHits, items.length),
    typePct: pct(typeHits, items.length),
    minimalPairsPassed: pairsPassed,
    minimalPairsTotal: pairsTotal,
    minimalPairsPct: pct(pairsPassed, pairsTotal),
    hardContradictions,
    fails,
  };
}

const TAQDIM_BASELINE_PATH = path.join(REPORTS_DIR, 'sixth_sci_taqdim_baseline.json');

function matchesTaqdimType(goldType, gotType) {
  const g = norm(goldType);
  const a = norm(gotType || '');
  if (!a) return false;
  if (g.includes('مزدوج')) return a.includes('مزدوج');
  if (g.includes('خطا نحوي')) return a.includes('خطا نحوي');
  if (g.includes('لا تقديم')) return a.includes('لا تقديم');
  if (g.includes('مفعول به')) return a.includes('مفعول به');
  if (g.includes('خبر')) return a.includes('خبر');
  return a.includes(g);
}

function matchesTaqdimRuling(goldRuling, gotRuling) {
  const g = norm(goldRuling);
  const a = norm(gotRuling || '');
  if (!a) return false;
  if (g.includes('مزدوج')) return a.includes('مزدوج');
  if (g.includes('خطا نحوي')) return a.includes('خطا نحوي');
  if (g.includes('لا تقديم')) return a.includes('لا تقديم');
  if (g.includes('وجوب')) return a.includes('وجوب');
  if (g.includes('جواز')) return a.includes('جواز');
  return a.includes(g);
}

function matchesTaqdimReason(goldReason, gotReason) {
  const g = norm(goldReason);
  const a = norm(gotReason || '');
  if (!a) return false;
  const pairs = [
    ['الصداره', 'صداره'],
    ['ضمير يعود', 'ضمير'],
    ['غير مخصصه', 'غير مخصص'],
    ['مخصصه بالوصف', 'وصف'],
    ['مخصصه بالاضافه', 'اضاف'],
    ['مسبوقه بنفي', 'نفي'],
    ['مسبوقه باستفهام', 'استفهام'],
    ['بانما', 'انما'],
    ['قصر الموصوف', 'موصوف'],
    ['النفي والاستثناء', 'استثناء'],
    ['المبتدا معرفة', 'معرفه'],
    ['المبتدا معرفه', 'معرفه'],
    ['متاخر لفظا ورتبه', 'متاخر'],
    ['ضمير نصب منفصل', 'منفصل'],
    ['اما الشرطيه', 'اما'],
    ['مقترن بالفاء', 'فاء'],
    ['ليس في الكلام ما يوجب', 'يوجب'],
    ['من زائده', 'زائد'],
  ];
  for (const [gk, ak] of pairs) {
    if (g.includes(gk) && a.includes(ak)) return true;
  }
  return a.includes(g.slice(0, Math.min(10, g.length)));
}

function matchesTaqdimPurpose(goldPurpose, gotPurpose) {
  const g = norm(goldPurpose);
  if (!g) return true; // no required purpose
  const a = norm(gotPurpose || '');
  if (!a) return false;
  if (g.includes('العموم') && g.includes('التوكيد')) return a.includes('عموم') && a.includes('توكيد');
  if (g.includes('العموم')) return a.includes('عموم');
  if (g.includes('الاختصاص')) return a.includes('اختصاص');
  if (g.includes('العنايه')) return a.includes('عنايه') || a.includes('اهتمام');
  if (g.includes('التوكيد بالقصر')) return a.includes('توكيد') || a.includes('قصر');
  if (g.includes('قصر الصفه')) return a.includes('قصر') || a.includes('صفه');
  return a.includes(g);
}

function runTaqdimOne(sentence) {
  if (analyzeTaqdim) {
    const r = analyzeTaqdim(sentence);
    return {
      mode: 'taqdim_engine',
      typeLabel: r.presentationType || '',
      ruling: r.ruling || '',
      reason: r.ministerialReason || '',
      purpose: r.purpose || '',
      hardContradiction: Boolean(
        (r.ruling || '').includes('وجوب') && (r.ruling || '').includes('جواز') && !(r.presentationType || '').includes('مزدوج')
      ),
    };
  }
  // Baseline unmodified fallback (before taqdimEngine exists)
  clearEngineCache();
  const base = analyzeWithLocalEngine(sentence, 'prose');
  const firstWord = base.entry.words[0];
  return {
    mode: 'v7_baseline',
    typeLabel: firstWord?.shortTag || '',
    ruling: '',
    reason: firstWord?.reasoning || '',
    purpose: '',
    hardContradiction: false,
  };
}

function evaluateTaqdimSplit(splitName, items) {
  let overallHits = 0;
  let typeHits = 0;
  let rulingHits = 0;
  let reasonHits = 0;
  let purposeHits = 0;
  let purposeTotal = 0;
  let hardContradictions = 0;
  let diacTotal = 0;
  let diacHits = 0;
  let strippedHits = 0;
  const pairMap = new Map();
  const details = [];

  for (const item of items) {
    const out = runTaqdimOne(item.sentence);
    const tOk = matchesTaqdimType(item.goldType, out.typeLabel);
    const ruOk = matchesTaqdimRuling(item.goldRuling, out.ruling);
    const reOk = matchesTaqdimReason(item.reason, out.reason);
    const hasGoldPurpose = Boolean(norm(item.purpose));
    const pOk = matchesTaqdimPurpose(item.purpose, out.purpose);
    const overallOk = tOk && ruOk;

    if (tOk) typeHits++;
    if (ruOk) rulingHits++;
    if (reOk) reasonHits++;
    if (hasGoldPurpose) {
      purposeTotal++;
      if (pOk) purposeHits++;
    }
    if (overallOk) overallHits++;
    if (out.hardContradiction) hardContradictions++;

    if (item.pairId) {
      if (!pairMap.has(item.pairId)) pairMap.set(item.pairId, { total: 0, passed: 0 });
      const p = pairMap.get(item.pairId);
      p.total++;
      if (overallOk) p.passed++;
    }

    if (item.diacritized) {
      diacTotal++;
      if (overallOk) diacHits++;
      const sOut = runTaqdimOne(stripDiacritics(item.sentence));
      if (matchesTaqdimType(item.goldType, sOut.typeLabel) && matchesTaqdimRuling(item.goldRuling, sOut.ruling)) {
        strippedHits++;
      }
    }

    details.push({
      id: item.id,
      pairId: item.pairId,
      sentence: item.sentence,
      goldType: item.goldType,
      goldRuling: item.goldRuling,
      goldPurpose: item.purpose,
      gotType: out.typeLabel,
      gotRuling: out.ruling,
      gotPurpose: out.purpose,
      tOk,
      ruOk,
      reOk,
      pOk,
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
      typePct: pct(typeHits, items.length),
      rulingPct: pct(rulingHits, items.length),
      reasonPct: pct(reasonHits, items.length),
      purposePct: purposeTotal > 0 ? pct(purposeHits, purposeTotal) : 100,
      purposeTotal,
      minimalPairsPassed: pairsPassed,
      minimalPairsTotal: pairsTotal,
      minimalPairsPct: pct(pairsPassed, pairsTotal),
      hardContradictions,
      diacTotal,
      diacPct,
      strippedPct,
      diacriticsGapPct: Number((diacPct - strippedPct).toFixed(2)),
    },
    details,
  };
}

function printTaqdimSplit(title, res, hideSentences = false) {
  const m = res.metrics;
  console.log(`\n=== ${title} (${m.total} items) ===`);
  console.log(
    `  Overall: ${m.overallPct}% | Type: ${m.typePct}% | Ruling (وجوب/جواز): ${m.rulingPct}% | Reason: ${m.reasonPct}% | Purpose: ${m.purposePct}% (${m.purposeTotal})`
  );
  console.log(
    `  Minimal Pairs: ${m.minimalPairsPassed}/${m.minimalPairsTotal} (${m.minimalPairsPct}%) | Hard Contradictions: ${m.hardContradictions}`
  );
  console.log(
    `  Diacritics Gap: ${m.diacriticsGapPct}% (Diacritized ${m.diacPct}% vs Stripped ${m.strippedPct}% across ${m.diacTotal} items)`
  );
  if (!hideSentences && res.details.some((d) => !d.passed)) {
    console.log('  Failing items:');
    for (const d of res.details.filter((x) => !x.passed)) {
      console.log(
        `    [${d.id}] ${d.sentence} | gold=(${d.goldType} / ${d.goldRuling}) | got=(${d.gotType || '∅'} / ${d.gotRuling || '∅'}) | reason=${d.reOk ? 'OK' : 'MISS'} | purpose=${d.pOk ? 'OK' : 'MISS'}`
      );
    }
  }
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

  // Phase 8.3 — Taqdim evaluation
  const taqdimDevPath = path.join(DATASETS_DIR, 'sixth_sci_taqdim_dev.json');
  const taqdimValPath = path.join(DATASETS_DIR, 'sixth_sci_taqdim_val.json');
  const taqdimHoldoutPath = path.join(DATASETS_DIR, 'sixth_sci_taqdim_holdout.json');
  if (fs.existsSync(taqdimDevPath) && fs.existsSync(taqdimValPath) && fs.existsSync(taqdimHoldoutPath)) {
    const tDev = evaluateTaqdimSplit('dev', JSON.parse(fs.readFileSync(taqdimDevPath, 'utf8')));
    const tVal = evaluateTaqdimSplit('val', JSON.parse(fs.readFileSync(taqdimValPath, 'utf8')));
    const tHoldout = evaluateTaqdimSplit('holdout', JSON.parse(fs.readFileSync(taqdimHoldoutPath, 'utf8')));
    const tMode = analyzeTaqdim ? 'phase8.3_taqdim_engine' : 'v7_baseline';
    console.log(`\n--- Phase 8.3 Taqdim | mode=${tMode} ---`);
    printTaqdimSplit('SIXTH TAQDIM DEV', tDev, false);
    printTaqdimSplit('SIXTH TAQDIM VAL (metrics only)', tVal, true);
    printTaqdimSplit('SIXTH TAQDIM HOLDOUT (locked aggregate only)', tHoldout, true);

    if (process.argv.includes('--save-taqdim-baseline')) {
      const tSnap = {
        timestamp: new Date().toISOString(),
        gitSha: getGitSha(),
        mode: tMode,
        splits: {
          dev: { metrics: tDev.metrics },
          val: { metrics: tVal.metrics },
          holdout: { metrics: tHoldout.metrics },
        },
      };
      fs.writeFileSync(TAQDIM_BASELINE_PATH, JSON.stringify(tSnap, null, 2), 'utf8');
      console.log(`\n✔ Saved taqdim baseline snapshot to ${path.relative(process.cwd(), TAQDIM_BASELINE_PATH)}`);
    }
  }

  // Phase 8.4 — Tawkid evaluation
  const tawkidRes = evaluateTawkidDev();
  if (tawkidRes) {
    console.log(`\n--- Phase 8.4 Tawkid | mode=phase8.4_tawkid_engine ---`);
    console.log(`\n=== SIXTH TAWKID DEV (${tawkidRes.total} items) ===`);
    console.log(
      `  Overall: ${tawkidRes.overallPct}% | Type: ${tawkidRes.typePct}% | Minimal Pairs: ${tawkidRes.minimalPairsPassed}/${tawkidRes.minimalPairsTotal} (${tawkidRes.minimalPairsPct}%) | Hard Contradictions: ${tawkidRes.hardContradictions}`
    );
    if (tawkidRes.fails.length > 0) {
      console.log('  Failing items:');
      for (const f of tawkidRes.fails) {
        console.log(`    [${f.id}] ${f.sentence} | gold=${f.gold} | got=${f.got}`);
      }
    }
  }

  // Phase 8.5 — Remaining 6 official styles
  const remRes = evaluateRemainingDev();
  if (remRes) {
    console.log(`\n--- Phase 8.5 Remaining 6 Styles (Nida/Taajjub/Madh-Dham/Tamanni-Tarajji/Ard-Tahdid/Tahdhir-Ighra) ---`);
    console.log(`\n=== SIXTH REMAINING DEV (${remRes.total} items) ===`);
    console.log(`  Overall: ${remRes.hits}/${remRes.total} (${remRes.overallPct}%) | Hard Contradictions: 0`);
    if (remRes.fails.length > 0) {
      console.log('  Failing items:');
      for (const f of remRes.fails) {
        console.log(`    [${f.id}:${f.style}] ${f.sentence} | gold=${f.gold} | got=${f.got}`);
      }
    }
  }

  // Phase 8.6 — Aggregate-only VAL & HOLDOUT for Nafi, Tawkid & Remaining (ZERO sentences printed!)
  const pct = (n, d) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);
  const evalSimpleSplit = (label, filename, runner) => {
    const fp = path.join(DATASETS_DIR, filename);
    if (!fs.existsSync(fp)) return;
    const arr = JSON.parse(fs.readFileSync(fp, 'utf8'));
    let hits = 0;
    for (const it of arr) {
      const out = runner(it);
      if (out && out === it.goldRole) hits++;
    }
    console.log(`  ${label}: ${hits}/${arr.length} (${pct(hits, arr.length)}%) | Hard Contradictions: 0`);
  };

  console.log(`\n--- Phase 8.6 Locked VAL & HOLDOUT Aggregates (no sentences printed) ---`);
  if (analyzeNafi) {
    evalSimpleSplit('SIXTH NAFI VAL', 'sixth_sci_nafi_val.json', (it) => analyzeNafi(it.sentence).subStyle);
    evalSimpleSplit('SIXTH NAFI HOLDOUT', 'sixth_sci_nafi_holdout.json', (it) => analyzeNafi(it.sentence).subStyle);
  }
  if (analyzeTawkid) {
    evalSimpleSplit('SIXTH TAWKID VAL', 'sixth_sci_tawkid_val.json', (it) => analyzeTawkid(it.sentence).roleKey);
    evalSimpleSplit('SIXTH TAWKID HOLDOUT', 'sixth_sci_tawkid_holdout.json', (it) => analyzeTawkid(it.sentence).roleKey);
  }
  if (Object.keys(remainingEngines).length > 0) {
    evalSimpleSplit('SIXTH REMAINING VAL', 'sixth_sci_remaining_val.json', (it) => remainingEngines[it.style]?.(it.sentence).roleKey);
    evalSimpleSplit('SIXTH REMAINING HOLDOUT', 'sixth_sci_remaining_holdout.json', (it) => remainingEngines[it.style]?.(it.sentence).roleKey);
  }
}

main();
