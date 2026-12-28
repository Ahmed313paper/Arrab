import type { ByokConfig, EntryKind, GrammarEntry } from '../types/arrab';
import { buildPoetryPrompt, buildProsePrompt, parseBridgeJson } from './jsonBridge';

export interface ByokError {
  ok: false;
  code: string;
  diagnostic: string;
  messageAr: string;
  messageEn: string;
  nextStepAr: string;
  nextStepEn: string;
}

export interface ByokSuccess<T> {
  ok: true;
  data: T;
}

export type ByokOutcome<T> = ByokSuccess<T> | ByokError;

function buildGeminiUrl(model: string): string {
  const cleanModel = model.trim() || 'gemini-2.5-flash';
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`;
}

function buildOpenAiUrl(baseUrl: string): string {
  const clean = (baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) return clean;
  return `${clean}/chat/completions`;
}

async function callProviderRaw(
  config: ByokConfig,
  prompt: string,
  maxTokens = 4096
): Promise<ByokOutcome<string>> {
  const key = config.apiKey.trim();
  const model = config.model.trim();
  if (!key) {
    return {
      ok: false,
      code: 'BYOK_MISSING_KEY',
      diagnostic: 'BYOK_MISSING_KEY: API key is empty',
      messageAr: 'لم يُدخَل مفتاح API بعد.',
      messageEn: 'No API key is configured.',
      nextStepAr: 'أدخل مفتاحك الشخصي في الإعدادات ← واجهة BYOK المتقدمة.',
      nextStepEn: 'Enter your personal key in Settings > Advanced BYOK API.',
    };
  }
  if (!model) {
    return {
      ok: false,
      code: 'BYOK_MISSING_MODEL',
      diagnostic: 'BYOK_MISSING_MODEL: Model ID is empty',
      messageAr: 'اسم النموذج (Model ID) فارغ.',
      messageEn: 'Model ID field is empty.',
      nextStepAr: 'حدد معرف نموذج صحيحاً في إعدادات BYOK.',
      nextStepEn: 'Provide a valid model identifier in BYOK settings.',
    };
  }

  try {
    if (config.provider === 'gemini') {
      const response = await fetch(buildGeminiUrl(model), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: maxTokens,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!response.ok) {
        const bodyText = await response.text().catch(() => '');
        return {
          ok: false,
          code: `HTTP_${response.status}`,
          diagnostic: `HTTP ${response.status} (Gemini / ${model}): ${bodyText.slice(0, 260)}`,
          messageAr: `رفض المزود الطلب برمز الحالة ${response.status}.`,
          messageEn: `Provider rejected request with status ${response.status}.`,
          nextStepAr: 'راجع صحة المفتاح، واسم النموذج، وحصة الاستخدام لدى المزود.',
          nextStepEn: 'Check your API key, model name, and quota with the provider.',
        };
      }
      const json = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        return {
          ok: false,
          code: 'EMPTY_PROVIDER_RESPONSE',
          diagnostic: 'EMPTY_PROVIDER_RESPONSE: candidates[0].content.parts[0].text missing',
          messageAr: 'عاد رد المزود بدون محتوى نصي.',
          messageEn: 'Provider returned an empty response body.',
          nextStepAr: 'أعد المحاولة أو استخدم جسر JSON اليدوي.',
          nextStepEn: 'Retry or use the manual JSON Bridge.',
        };
      }
      return { ok: true, data: text };
    }

    // OpenAI-compatible Chat Completions (Authorization: Bearer header)
    const response = await fetch(buildOpenAiUrl(config.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: maxTokens,
        messages: [
          {
            role: 'system',
            content: 'You are an expert classical Arabic grammarian. Output strictly valid JSON only.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      return {
        ok: false,
        code: `HTTP_${response.status}`,
        diagnostic: `HTTP ${response.status} (OpenAI-compat / ${model}): ${bodyText.slice(0, 260)}`,
        messageAr: `رفض المزود الطلب برمز الحالة ${response.status}.`,
        messageEn: `Provider rejected request with status ${response.status}.`,
        nextStepAr: 'تأكد من رابط Base URL والمفتاح واسم النموذج.',
        nextStepEn: 'Verify the Base URL, API key, and model ID.',
      };
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content;
    if (!text) {
      return {
        ok: false,
        code: 'EMPTY_PROVIDER_RESPONSE',
        diagnostic: 'EMPTY_PROVIDER_RESPONSE: choices[0].message.content missing',
        messageAr: 'عاد رد المزود بدون محتوى نصي.',
        messageEn: 'Provider returned an empty response body.',
        nextStepAr: 'أعد المحاولة أو استخدم جسر JSON اليدوي.',
        nextStepEn: 'Retry or use the manual JSON Bridge.',
      };
    }
    return { ok: true, data: text };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      diagnostic: `NETWORK_ERROR: ${detail}`,
      messageAr: 'تعذر الاتصال بالمزود من الجهاز.',
      messageEn: 'Could not reach the provider from this device.',
      nextStepAr: 'تأكد من الاتصال بالإنترنت أو صلاحيات CORS للمزود، أو استخدم جسر JSON اليدوي.',
      nextStepEn: 'Check your internet connection or provider CORS headers, or use the manual JSON Bridge.',
    };
  }
}

export async function testByokConnection(config: ByokConfig): Promise<ByokOutcome<string>> {
  const probe = await callProviderRaw(
    config,
    'Return exactly this JSON object: {"status":"ok"}',
    64
  );
  if (!probe.ok) return probe;
  return { ok: true, data: `${config.provider} / ${config.model}` };
}

export async function analyzeWithByok(
  config: ByokConfig,
  input: { text: string; kind: Exclude<EntryKind, 'quran' | 'single_word'>; previousVerse?: string }
): Promise<ByokOutcome<GrammarEntry>> {
  const prompt =
    input.kind === 'poetry'
      ? buildPoetryPrompt(input.text, input.previousVerse)
      : buildProsePrompt(input.text);

  const rawResult = await callProviderRaw(config, prompt, 4096);
  if (!rawResult.ok) return rawResult;

  const parsed = parseBridgeJson(rawResult.data, {
    source: 'ai_byok',
    fallbackKind: input.kind,
    idPrefix: 'byok',
  });

  if (!parsed.ok) {
    return {
      ok: false,
      code: parsed.code,
      diagnostic: parsed.diagnostic,
      messageAr: parsed.messageAr,
      messageEn: parsed.messageEn,
      nextStepAr: parsed.nextStepAr,
      nextStepEn: parsed.nextStepEn,
    };
  }
  return { ok: true, data: parsed.entry };
}
