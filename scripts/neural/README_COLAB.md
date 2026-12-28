# تدريب وتصدير حزمة ONNX لمحلّل عَرّاب المحلي (Google Colab مجاني)

هذا الدليل يتيح لك تدريب وتكميم (`INT8`) نموذج عربي متخصص (`CAMeLBERT` أو `AraBERT`) مجاناً على **Google Colab (T4 GPU)** دون استهلاك مساحة أو معالج جهازك، ثم استضافته مجاناً وتثبيته داخل **عَرّاب ← الإعدادات ← البيانات والحزم**.

## الخطوات على Google Colab

1. افتح [Google Colab](https://colab.research.google.com) واختر **Runtime → Change runtime type → T4 GPU**.
2. ثبّت المكتبات المطلوبة:
```bash
!pip install -q torch transformers onnx onnxruntime
```
3. نزّل بيانات **Universal Dependencies Arabic-PADT**:
```bash
!git clone --depth 1 https://github.com/UniversalDependencies/UD_Arabic-PADT.git
```
4. انسخ السكربت `scripts/neural/train_and_export_onnx.py` من المستودع وشغّله:
```bash
!python train_and_export_onnx.py \
  --base-model CAMeL-Lab/bert-base-arabic-camelbert-msa \
  --train-conllu UD_Arabic-PADT/ar_padt-ud-train.conllu \
  --out-dir ./arrab_onnx_pack \
  --host-base-url https://github.com/Ahmed313paper/Arrab/releases/download/neural-v1 \
  --epochs 3
```
*(يمكنك استبدال `--base-model` بـ `aubmindlab/bert-base-arabertv02` حسب رغبتك).*

5. بعد الانتهاء ستجد 4 ملفات جاهزة داخل `./arrab_onnx_pack`:
   - `model_int8.onnx` (مكمّم `INT8`، عادةً ~100–115 MB)
   - `vocab.txt`
   - `labels.json`
   - `manifest.json` (يتضمّن `sha256` و `sizeBytes` متطابقة 100% مع `src/lib/neural/modelSchema.ts`)

6. ارفع الملفات الأربعة مجاناً على **GitHub Releases** (تحت وسم مثل `neural-v1`) أو **Hugging Face Hub**.
7. داخل تطبيق **عَرّاب**:
   - افتح **الإعدادات ← البيانات والحزم ← المحلّل الذكي المحلي (أوفلاين · ONNX)**.
   - الصق رابط `https://.../manifest.json` واضغط **تثبيت الحزمة** (أو استورد الملفات الثلاثة محلياً من الهاتف).
   - سيتحقق التطبيق تلقائياً من بصمة `SHA-256` ويحفظ النموذج للعمل دون إنترنت ودون أي مفتاح API.

## قائمة التحقّق من التراخيص قبل النشر العام
- راجع رخصة النموذج الأساسي المختار (`CAMeLBERT` / `AraBERTv02` — تحقّق من شروط الاستخدام التجاري أو الإسناد).
- راجع رخصة بيانات **UD Arabic-PADT** (`CC BY-NC-SA 4.0` — غير تجارية تتطلب الإسناد والمشاركة بالمثل).
- أدرج النص الصحيح للرخصة داخل خيار `--license` ليظهر تلقائياً في **عَرّاب ← الإعدادات ← عن التطبيق والخصوصية**.
