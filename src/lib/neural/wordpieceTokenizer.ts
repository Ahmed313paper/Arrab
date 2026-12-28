/**
 * Pure TypeScript BERT / WordPiece Tokenizer for AraBERT & CAMeLBERT vocab.txt.
 * Maintains exact word-to-first-subword alignment so multi-subword Arabic tokens
 * map cleanly back to the original surface words without dropping indices.
 */

export interface WordPieceEncoding {
  inputIds: BigInt64Array;
  attentionMask: BigInt64Array;
  tokenTypeIds: BigInt64Array;
  /** Original surface words */
  words: string[];
  /** Index in inputIds of the first subword for each original word (-1 if truncated) */
  wordToFirstSubwordIndex: number[];
  /** Human-readable subword pieces (for debugging/tests) */
  pieces: string[];
}

export class WordPieceTokenizer {
  private readonly vocab: Map<string, number>;
  private readonly clsId: number;
  private readonly sepId: number;
  private readonly unkId: number;
  private readonly padId: number;
  private readonly maxInputCharsPerWord = 100;

  constructor(vocabText: string) {
    this.vocab = new Map();
    const lines = vocabText.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const tok = lines[i];
      if (tok.length > 0 && !this.vocab.has(tok)) {
        this.vocab.set(tok, i);
      }
    }
    this.padId = this.vocab.get('[PAD]') ?? 0;
    this.unkId = this.vocab.get('[UNK]') ?? 100;
    this.clsId = this.vocab.get('[CLS]') ?? 101;
    this.sepId = this.vocab.get('[SEP]') ?? 102;
  }

  get vocabSize(): number {
    return this.vocab.size;
  }

  private normalizeTokenForLookup(word: string): string {
    // Strip tatweel and diacritics only if the exact vocalized token is absent from vocab
    if (this.vocab.has(word)) return word;
    const stripped = word
      .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا');
    return stripped || word;
  }

  private splitWordIntoSubwords(rawWord: string): Array<{ piece: string; id: number }> {
    const token = this.normalizeTokenForLookup(rawWord);
    const chars = Array.from(token);
    if (chars.length === 0 || chars.length > this.maxInputCharsPerWord) {
      return [{ piece: '[UNK]', id: this.unkId }];
    }

    const out: Array<{ piece: string; id: number }> = [];
    let start = 0;

    while (start < chars.length) {
      let end = chars.length;
      let matchedPiece: string | null = null;
      let matchedId = -1;

      while (start < end) {
        const substr = (start > 0 ? '##' : '') + chars.slice(start, end).join('');
        const id = this.vocab.get(substr);
        if (id !== undefined) {
          matchedPiece = substr;
          matchedId = id;
          break;
        }
        end--;
      }

      if (matchedPiece === null) {
        return [{ piece: '[UNK]', id: this.unkId }];
      }

      out.push({ piece: matchedPiece, id: matchedId });
      start = end;
    }

    return out;
  }

  encodeWords(words: string[], maxSeqLen = 128): WordPieceEncoding {
    const ids: number[] = [this.clsId];
    const pieces: string[] = ['[CLS]'];
    const wordToFirstSubwordIndex: number[] = [];

    const maxBodyLen = Math.max(2, maxSeqLen - 2);

    for (const word of words) {
      const subwords = this.splitWordIntoSubwords(word);
      if (ids.length - 1 + subwords.length > maxBodyLen) {
        wordToFirstSubwordIndex.push(-1);
        continue;
      }
      wordToFirstSubwordIndex.push(ids.length);
      for (const sw of subwords) {
        ids.push(sw.id);
        pieces.push(sw.piece);
      }
    }

    ids.push(this.sepId);
    pieces.push('[SEP]');

    const seqLen = ids.length;
    const inputIds = new BigInt64Array(seqLen);
    const attentionMask = new BigInt64Array(seqLen);
    const tokenTypeIds = new BigInt64Array(seqLen);

    for (let i = 0; i < seqLen; i++) {
      inputIds[i] = BigInt(ids[i]);
      attentionMask[i] = ids[i] === this.padId ? 0n : 1n;
      tokenTypeIds[i] = 0n;
    }

    return {
      inputIds,
      attentionMask,
      tokenTypeIds,
      words,
      wordToFirstSubwordIndex,
      pieces,
    };
  }
}
