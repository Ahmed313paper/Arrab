# دليل حلقة التحسين الذاتي — ARRAB فيز Lab v2

هذا المختبر معزول بالكامل داخل مجلد `benchmark/` ولا يُستورَد أي ملف منه داخل `src/` لضمان بقاء حزمة APK خفيفة وخالية من أي بيانات اختبار.

---

## 1. القواعد الصارمة ضد التكيّف المفرط (Anti-Overfitting Rules)

1. **ممنوع تماماً** كتابة قواعد أو شروط مخصّصة لجُمل الاختبار حرفياً (No hardcoding test strings).
2. **ممنوع تماماً** ملء ذاكرة المستخدم (`userEntries` / `Feedback Memory`) لتمرير الاختبارات؛ التقييم الافتراضي يعمل بوضع `--mode=rules` (محرّك القواعد الصافي مع تفريغ الذاكرة قبل كل جملة).
3. **لا تفتح `val.json` لصياغة قواعد مخصّصة له** — يُستخدم `val.json` كبوابة تعميم فقط (`Generalization Gate`).
4. **`holdout.json` مقفول بالكامل** — لا يُشغَّل إلا كل **3 إلى 5 دورات مقبولة**، ولا يطبع سوى النسب الإجمالية فقط (دون كشف الجمل إلا عند تمرير `--reveal` يدوياً عند الضرورة القصوى).
5. **عزلة التقسيمات:** يجب أن يجتاز `npm run eval:validate` دائماً (صفر تسرّب بعد التطبيع بين `dev` و`val` و`holdout` و`real_bugs`).

---

## 2. دورة التحسين المنضبطة (ONE Cluster Per Iteration)

في كل دورة تحسين واحدة:

1. **افحص أعلى عنقود أخطاء واحد فقط** في `dev` من تقرير `benchmark/reports/report.html` أو مخرجات `npm run eval:dev`.
2. **اختر مسار الإصلاح العام المناسب:**
   - **حارس اتساق صرفي/إعرابي عام (Sanity Guard):** مثل منع إعراب اسم منوّن بالفتح (`اً`) مرفوعاً، أو منع تعارض الشارة مع الملخص الامتحاني.
   - **قاعدة نحوية عامة (General Syntactic Rule):** مثل رصد الحال المنصوبة بعد فعل لازم بفاعل مستتر، أو التمييز بعد أفعال الزيادة والامتلاء.
   - **تصدير للطبقة العصبية (ONNX):** إذا كانت الحالة ملتبسة دلالياً ولا تحسمها قاعدة عامة، صدّرها إلى `benchmark/exports/hard_examples.jsonl` عبر `npm run eval:export-jsonl` لتدريب حزمة ONNX لاحقاً.
3. **شغّل بوابة القبول بعد التعديل:**
   ```bash
   npm run eval:dev -- --compare-baseline --label="iter-N-cluster-name"
   npm run eval:bugs -- --compare-baseline
   ```
4. **شروط القبول (Acceptance Gate):**
   يُرفَض التعديل تلقائياً (exit code `1`) إذا حدث أي مما يلي:
   - زيادة في `Hard Contradictions` في `dev` أو `val`.
   - زيادة في أخطاء `real_bugs`.
   - هبوط `val Overall%` أو `val High-Conf Precision%` بأكثر من `-0.5%`.
   - تضاعف زمن `p95` بأكثر من `2x`.
5. **عند الفشل:** تراجع فوراً (`git checkout -- src/`) وأعد صياغة القاعدة بشكل أعمّ.
6. **كل 3–5 دورات مقبولة:** شغّل `npm run eval:holdout` لمراقبة التعميم الحقيقي دون كشف النصوص، وحدث `baseline.json` عند تثبيت مرحلة جديدة (`--save-baseline`).

---

## 3. ترقية جُمل `needs_review` قبل ضمّها إلى `holdout.json`

قبل تحويل أي جملة حالتها `needs_review` إلى `verified` أو نقلها إلى `holdout.json`:
1. راجع الإعراب المستهدف (`expectedRole` / `expectedCase` / `expectedSign`) مقابل مرجع نحوي معتمد (مثل النحو الوافي أو جامع الدروس العربية).
2. تحقّق من وجود وجه إعرابي ثانٍ مقبول؛ إن وُجد فأضفه في `validAlternatives[]`.
3. تأكد أن الجملة غير مكررة بعد التطبيع في أي ملف آخر بتشغيل `npm run eval:validate`.
4. حدّث `reviewStatus` إلى `"verified"`.

---

## 4. الأوامر المتاحة

| الأمر | الوظيفة |
|---|---|
| `npm run eval:validate` | التحقق من سلامة المعرّفات والأزواج الدنيا وصفر التسرّب |
| `npm run eval:dev` | تقييم `dev` + `val` وتحديث `report.html` و`history.jsonl` |
| `npm run eval:bugs` | تقييم أخطاء المستخدمين الحقيقية (`real_bugs.json`) |
| `npm run eval:holdout` | تقييم `holdout.json` بنسب إجمالية فقط (بدون كشف الجمل) |
| `npm run eval:export-jsonl` | تصدير الحالات الصعبة والملتبسة إلى `benchmark/exports/hard_examples.jsonl` |
