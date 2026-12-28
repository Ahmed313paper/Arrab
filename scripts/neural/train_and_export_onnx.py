#!/usr/bin/env python3
"""
ARRAB Phase 7 — On-Device Arabic Encoder (CAMeLBERT / AraBERT) Training & INT8 ONNX Export.

Trains a lightweight multi-task token classification head (POS + Case/Mood + UD Dependency Label)
on Universal Dependencies Arabic-PADT (.conllu) + optional Quran morphology data, exports to ONNX
compatible with `onnxruntime-web` WASM backend, runs dynamic INT8 quantization, and emits a
verified `manifest.json` matching `src/lib/neural/modelSchema.ts`.

Run on Google Colab (free T4 GPU). See `scripts/neural/README_COLAB.md`.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
from typing import Dict, List, Tuple

import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from transformers import AutoConfig, AutoModel, AutoTokenizer, get_linear_schedule_with_warmup
from onnxruntime.quantization import QuantType, quantize_dynamic

POS_LABELS = [
    "NOUN", "VERB", "ADJ", "ADV", "ADP", "PRON", "DET", "CCONJ", "SCONJ", "PART", "PROPN", "NUM", "PUNCT", "X"
]
CASE_LABELS = ["NOM", "ACC", "GEN", "INDEC", "VERB"]
DEP_LABELS = [
    "root", "nsubj", "obj", "iobj", "obl", "nmod", "amod", "advcl", "advmod", "xcomp", "case", "cc", "conj", "dep"
]


def parse_conllu(path: Path) -> List[Dict]:
    sentences: List[Dict] = []
    words, pos_ids, case_ids, dep_ids = [], [], [], []
    pos_map = {k: i for i, k in enumerate(POS_LABELS)}
    case_map = {k: i for i, k in enumerate(CASE_LABELS)}
    dep_map = {k: i for i, k in enumerate(DEP_LABELS)}

    with path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                if words:
                    sentences.append({"words": words, "pos": pos_ids, "case": case_ids, "dep": dep_ids})
                    words, pos_ids, case_ids, dep_ids = [], [], [], []
                continue
            if line.startswith("#"):
                continue
            cols = line.split("\t")
            if len(cols) < 8 or "-" in cols[0] or "." in cols[0]:
                continue
            form, upos, feats, deprel = cols[1], cols[3], cols[5], cols[7].split(":")[0]
            case_val = "VERB" if upos == "VERB" else "INDEC"
            for feat in feats.split("|"):
                if feat.startswith("Case="):
                    c = feat.split("=", 1)[1].upper()
                    if c in ("NOM", "ACC", "GEN"):
                        case_val = c
            words.append(form)
            pos_ids.append(pos_map.get(upos, pos_map["X"]))
            case_ids.append(case_map.get(case_val, case_map["INDEC"]))
            dep_ids.append(dep_map.get(deprel, dep_map["dep"]))

    if words:
        sentences.append({"words": words, "pos": pos_ids, "case": case_ids, "dep": dep_ids})
    return sentences


class ArabicSyntaxDataset(Dataset):
    def __init__(self, samples: List[Dict], tokenizer, max_len: int = 128):
        self.samples = samples
        self.tokenizer = tokenizer
        self.max_len = max_len

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        s = self.samples[idx]
        enc = self.tokenizer(
            s["words"],
            is_split_into_words=True,
            truncation=True,
            max_length=self.max_len,
            padding="max_length",
            return_tensors="pt",
        )
        word_ids = enc.word_ids(batch_index=0)
        pos_t = torch.full((self.max_len,), -100, dtype=torch.long)
        case_t = torch.full((self.max_len,), -100, dtype=torch.long)
        dep_t = torch.full((self.max_len,), -100, dtype=torch.long)

        prev_w = None
        for i, w_idx in enumerate(word_ids):
            if w_idx is not None and w_idx != prev_w and w_idx < len(s["pos"]):
                pos_t[i] = s["pos"][w_idx]
                case_t[i] = s["case"][w_idx]
                dep_t[i] = s["dep"][w_idx]
            prev_w = w_idx

        return {
            "input_ids": enc["input_ids"].squeeze(0),
            "attention_mask": enc["attention_mask"].squeeze(0),
            "pos_labels": pos_t,
            "case_labels": case_t,
            "dep_labels": dep_t,
        }


class ArrabMultiTaskEncoder(nn.Module):
    def __init__(self, base_model_name: str):
        super().__init__()
        self.config = AutoConfig.from_pretrained(base_model_name)
        self.encoder = AutoModel.from_pretrained(base_model_name, config=self.config)
        hidden = self.config.hidden_size
        self.dropout = nn.Dropout(0.1)
        self.pos_head = nn.Linear(hidden, len(POS_LABELS))
        self.case_head = nn.Linear(hidden, len(CASE_LABELS))
        self.dep_head = nn.Linear(hidden, len(DEP_LABELS))

    def forward(
        self, input_ids: torch.Tensor, attention_mask: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        out = self.encoder(input_ids=input_ids, attention_mask=attention_mask)
        seq = self.dropout(out.last_hidden_state)
        return self.pos_head(seq), self.case_head(seq), self.dep_head(seq)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description="Train & export ARRAB Phase 7 ONNX Arabic parser.")
    parser.add_argument(
        "--base-model",
        default="CAMeL-Lab/bert-base-arabic-camelbert-msa",
        help="Hugging Face Arabic BERT backbone (e.g. CAMeLBERT or AraBERTv02).",
    )
    parser.add_argument("--train-conllu", required=True, help="Path to UD Arabic-PADT train.conllu")
    parser.add_argument("--out-dir", default="./arrab_onnx_pack", help="Output directory for pack files")
    parser.add_argument("--host-base-url", default="https://example.com/arrab-pack", help="Final HTTPS hosting base URL")
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--max-seq-len", type=int, default=128)
    parser.add_argument("--lr", type=float, default=3e-5)
    parser.add_argument("--license", default="Verify base model + UD Arabic-PADT license before public release")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    tokenizer = AutoTokenizer.from_pretrained(args.base_model)
    samples = parse_conllu(Path(args.train_conllu))
    if not samples:
        raise RuntimeError("No sentences parsed from --train-conllu")

    dataset = ArabicSyntaxDataset(samples, tokenizer, max_len=args.max_seq_len)
    loader = DataLoader(dataset, batch_size=args.batch_size, shuffle=True)

    model = ArrabMultiTaskEncoder(args.base_model).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr)
    total_steps = len(loader) * args.epochs
    scheduler = get_linear_schedule_with_warmup(optimizer, int(total_steps * 0.1), total_steps)
    loss_fn = nn.CrossEntropyLoss(ignore_index=-100)

    model.train()
    for epoch in range(args.epochs):
        total_loss = 0.0
        for batch in loader:
            optimizer.zero_grad()
            pos_l, case_l, dep_l = model(
                batch["input_ids"].to(device), batch["attention_mask"].to(device)
            )
            loss = (
                loss_fn(pos_l.view(-1, len(POS_LABELS)), batch["pos_labels"].to(device).view(-1))
                + loss_fn(case_l.view(-1, len(CASE_LABELS)), batch["case_labels"].to(device).view(-1))
                + loss_fn(dep_l.view(-1, len(DEP_LABELS)), batch["dep_labels"].to(device).view(-1))
            )
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
            total_loss += loss.item()
        print(f"Epoch {epoch + 1}/{args.epochs} — loss: {total_loss / max(1, len(loader)):.4f}")

    # Export FP32 ONNX -> Dynamic INT8 ONNX
    model.eval().cpu()
    fp32_path = out_dir / "model_fp32.onnx"
    int8_path = out_dir / "model_int8.onnx"
    dummy_ids = torch.ones((1, 16), dtype=torch.long)
    dummy_mask = torch.ones((1, 16), dtype=torch.long)

    torch.onnx.export(
        model,
        (dummy_ids, dummy_mask),
        str(fp32_path),
        opset_version=14,
        input_names=["input_ids", "attention_mask"],
        output_names=["pos_logits", "case_logits", "dep_logits"],
        dynamic_axes={
            "input_ids": {0: "batch", 1: "seq"},
            "attention_mask": {0: "batch", 1: "seq"},
            "pos_logits": {0: "batch", 1: "seq"},
            "case_logits": {0: "batch", 1: "seq"},
            "dep_logits": {0: "batch", 1: "seq"},
        },
    )
    quantize_dynamic(str(fp32_path), str(int8_path), weight_type=QuantType.QUInt8)
    os.remove(fp32_path)

    # Export vocab.txt & labels.json
    tokenizer.save_vocabulary(str(out_dir))
    labels_path = out_dir / "labels.json"
    labels_path.write_text(
        json.dumps({"posLabels": POS_LABELS, "caseLabels": CASE_LABELS, "depLabels": DEP_LABELS}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    digest = sha256_file(int8_path)
    size_bytes = int8_path.stat().st_size
    base_url = args.host_base_url.rstrip("/")

    manifest = {
        "modelId": f"arrab-{Path(args.base_model).name}-int8",
        "version": "1.0.0",
        "displayName": f"ARRAB Arabic Parser ({Path(args.base_model).name} INT8)",
        "license": args.license,
        "attribution": f"Fine-tuned from {args.base_model} on UD Arabic-PADT",
        "sizeBytes": size_bytes,
        "sha256": digest,
        "modelUrl": f"{base_url}/model_int8.onnx",
        "vocabUrl": f"{base_url}/vocab.txt",
        "labelsUrl": f"{base_url}/labels.json",
        "maxSeqLen": args.max_seq_len,
        "inputNames": {
            "inputIds": "input_ids",
            "attentionMask": "attention_mask",
        },
        "posLabels": POS_LABELS,
        "caseLabels": CASE_LABELS,
        "depLabels": DEP_LABELS,
        "architecture": "bert-wordpiece-token-head",
    }
    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✓ Exported {int8_path.name} ({size_bytes / (1024 * 1024):.1f} MB, sha256={digest[:16]}...)")
    print(f"✓ Manifest written to {manifest_path}")


if __name__ == "__main__":
    main()
