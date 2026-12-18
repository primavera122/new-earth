#!/usr/bin/env python3
"""NEW EARTH vocabulary worker. Only reviewed rows may be published.
Requires Python 3 and psql. VOCAB_DATABASE_URL is a runtime secret.
No model API is called; incomplete content remains in the review queue.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import uuid

EXAMS = ("GAOKAO", "CET4", "CET6", "KAOYAN", "IELTS", "TOEFL")
BATCH = 500
CHUNK = 25
WDQS = "https://query.wikidata.org/sparql"
WORD = re.compile(r"^[a-z]+(?:[-' ][a-z]+)*$")
HAN = re.compile(r"[\u3400-\u9fff]")
LEX = re.compile(r"^https?://www\.wikidata\.org/entity/(L\d+)$")
LICENSES = {"ORIGINAL", "CC0-1.0", "PUBLIC-DOMAIN"}

def sql_value(obj):
    value = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    tag = "$ne_" + uuid.uuid4().hex + "$"
    while tag in value:
        tag = "$ne_" + uuid.uuid4().hex + "$"
    return tag + value + tag + "::jsonb"

def db(sql):
    url = os.environ.get("VOCAB_DATABASE_URL")
    if not url:
        raise RuntimeError("VOCAB_DATABASE_URL is not configured")
    env = os.environ.copy()
    env["PGDATABASE"] = url
    env.setdefault("PGSSLMODE", "require")
    env.setdefault("PGCONNECT_TIMEOUT", "15")
    result = subprocess.run(
        ["psql", "-X", "-w", "-qAt", "-v", "ON_ERROR_STOP=1"],
        input=sql + "\n", encoding="utf-8", capture_output=True,
        env=env, timeout=180, check=False,
    )
    if result.returncode:
        raise RuntimeError("Database request failed; psql exit " + str(result.returncode))
    return json.loads(result.stdout.strip())

def prepare(exam):
    batches = 0
    while True:
        result = db("select private.ne_vocab_prepare_batch('" + exam + "',500);")
        if not result["processed"]:
            return batches
        batches += 1
        print(json.dumps({"prepare": exam, **result}, ensure_ascii=False), flush=True)

def query_text(words):
    if not all(WORD.fullmatch(w) for w in words):
        raise ValueError("Unexpected word in match batch")
    values = " ".join(json.dumps(w) + "@" + lang for w in words
                      for lang in ("en", "en-gb", "en-us"))
    return """
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX dct: <http://purl.org/dc/terms/>
PREFIX ontolex: <http://www.w3.org/ns/lemon/ontolex#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT DISTINCT ?lemma ?lex ?gloss WHERE {
 VALUES ?lemma { """ + values + """ }
 ?lex dct:language wd:Q1860; wikibase:lemma ?lemma; ontolex:sense ?sense.
 {
   ?sense skos:definition ?gloss.
   FILTER(LANGMATCHES(LANG(?gloss),"zh"))
 } UNION {
   ?sense wdt:P5972 ?target.
   ?zhlex dct:language wd:Q7850; ontolex:sense ?target; wikibase:lemma ?gloss.
   FILTER(LANGMATCHES(LANG(?gloss),"zh"))
 }
}
ORDER BY ?lemma ?lex ?gloss
"""

def parse_matches(words, data):
    found = {w: {} for w in words}
    for row in data["results"]["bindings"]:
        word = row["lemma"]["value"].strip().lower()
        gloss = row["gloss"]["value"].strip()
        match = LEX.fullmatch(row["lex"]["value"])
        if word in found and match and HAN.search(gloss) and 0 < len(gloss) <= 180:
            found[word][(gloss, match.group(1))] = {
                "gloss": gloss,
                "source_url": "https://www.wikidata.org/wiki/Lexeme:" + match.group(1),
            }
    return [{"word": w, "candidates": [v for k, v in sorted(found[w].items())][:50]}
            for w in words]

def fetch_matches(words):
    payload = urllib.parse.urlencode({"query": query_text(words), "format": "json"}).encode()
    request = urllib.request.Request(
        WDQS, data=payload, headers={
            "Accept": "application/sparql-results+json",
            "User-Agent": "NewEarthVocabularyImporter/1.0 (https://github.com/primavera122/new-earth)",
            "Content-Type": "application/x-www-form-urlencoded",
        })
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=70) as response:
                data = json.load(response)
            return parse_matches(words, data)
        except (OSError, ValueError, KeyError, TypeError):
            if attempt == 2:
                raise RuntimeError("Wikidata query failed; unprocessed words remain resumable") from None
            time.sleep(5 * (attempt + 1))

def match_all(max_batches):
    for _ in range(max_batches):
        words = db("select private.ne_vocab_match_candidates(500);")
        if not words:
            return
        for offset in range(0, len(words), CHUNK):
            chunk = words[offset:offset + CHUNK]
            rows = fetch_matches(chunk)
            result = db("select private.ne_vocab_record_matches(" + sql_value(rows) + ");")
            print(json.dumps({"match": result}, ensure_ascii=False), flush=True)
            if result["recorded"] + result["skipped"] != len(rows):
                raise RuntimeError("Unexpected match write count")
            time.sleep(1)
    print("Batch limit reached; run again to resume.", flush=True)

def stable_shuffle(items, seed):
    return sorted(items, key=lambda item: hashlib.sha256((seed + "|" + item).encode()).hexdigest())

def build_rows(entries):
    if not isinstance(entries, list) or len(entries) > BATCH:
        raise ValueError("Input must contain at most 500 content records")
    unique = {}
    for entry in entries:
        word = entry["word"].strip().lower()
        if not WORD.fullmatch(word) or word in unique:
            raise ValueError("Invalid or duplicated word")
        if entry.get("source_license") not in LICENSES or not entry.get("source_url"):
            raise ValueError("Missing approved provenance")
        for field in ("meaning_zh", "example_en", "example_zh", "pos"):
            if not isinstance(entry.get(field), str) or not entry[field].strip():
                raise ValueError("Missing required field: " + field)
        if not HAN.search(entry["meaning_zh"]) or not HAN.search(entry["example_zh"]):
            raise ValueError("Chinese meaning or example is missing")
        if not re.search(r"(?<![A-Za-z])" + re.escape(word) + r"(?![A-Za-z])",
                         entry["example_en"], re.I):
            raise ValueError("Exact word is missing from example: " + word)
        unique[word] = entry
    rows = []
    errors = []
    for word, entry in unique.items():
        meaning = entry["meaning_zh"].strip()
        others = []
        seen_meanings = {meaning}
        for other in stable_shuffle(list(unique), word + "|distractors"):
            if other == word or unique[other]["pos"] != entry["pos"]:
                continue
            gloss = unique[other]["meaning_zh"].strip()
            if gloss in seen_meanings or gloss in meaning or meaning in gloss:
                continue
            seen_meanings.add(gloss)
            others.append(other)
            if len(others) == 3:
                break
        if len(others) != 3:
            errors.append({"word": word, "reason": "insufficient same-POS distractors"})
            continue
        options = stable_shuffle([meaning] + [unique[w]["meaning_zh"].strip() for w in others], word+"|meaning")
        reading = stable_shuffle([word] + others, word+"|reading")
        cloze = re.sub(r"(?<![A-Za-z])" + re.escape(word) + r"(?![A-Za-z])",
                       "_____", entry["example_en"], flags=re.I)
        rows.append({
            "word": word, "meaning_zh": meaning,
            "example_en": entry["example_en"], "example_zh": entry["example_zh"],
            "options": options, "correct_option": options.index(meaning),
            "reading_prompt": cloze + " （" + meaning + "）",
            "reading_options": reading, "reading_correct_option": reading.index(word),
            "source_url": entry["source_url"], "source_license": entry["source_license"],
        })
    return rows, errors

def stage(path):
    with open(path, encoding="utf-8") as file:
        entries = json.load(file)
    rows, errors = build_rows(entries)
    result = db("select private.ne_vocab_stage_batch(" + sql_value(rows) + ");")
    print(json.dumps({"stage": result, "local_errors": errors}, ensure_ascii=False))

def publish():
    while True:
        result = db("select private.ne_vocab_publish_batch(500);")
        print(json.dumps({"publish": result}, ensure_ascii=False), flush=True)
        if not sum(result.get(k, 0) for k in ("published", "invalid", "existing")):
            return

def self_test():
    words = ["book", "table", "chair", "window"]
    assert '"book"@en' in query_text(words)
    sample = {"results":{"bindings":[{"lemma":{"value":"book"},"lex":{"value":"http://www.wikidata.org/entity/L123"},"gloss":{"value":"书籍"}}]}}
    result = parse_matches(words, sample)
    assert len(result) == 4 and result[0]["candidates"][0]["gloss"] == "书籍" and result[1]["candidates"] == []
    glosses = ["书籍", "桌子", "椅子", "窗户"]
    entries = [{"word":w,"meaning_zh":m,"example_en":"The "+w+" is here.","example_zh":"这个物品在这里。","pos":"noun","source_license":"ORIGINAL","source_url":"urn:new-earth:self-test"} for w,m in zip(words,glosses)]
    rows, errors = build_rows(entries)
    assert len(rows) == 4 and not errors
    for r in rows:
        assert r["options"][r["correct_option"]] == r["meaning_zh"]
        assert r["reading_options"][r["reading_correct_option"]] == r["word"]
        assert "_____" in r["reading_prompt"]
    assert build_rows(entries[:1])[0] == []
    try:
        build_rows(entries + [entries[0]])
    except ValueError:
        pass
    else:
        raise AssertionError("Duplicate not rejected")
    print("Offline self-test passed; no database writes.")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["self-test","prepare","match","stage","publish","report","run"])
    parser.add_argument("--exam", choices=EXAMS, default="GAOKAO")
    parser.add_argument("--file")
    parser.add_argument("--max-batches", type=int, default=20)
    args = parser.parse_args()
    if not 1 <= args.max_batches <= 50:
        parser.error("--max-batches must be 1..50")
    if args.command == "self-test":
        self_test(); return
    if args.command in ("prepare","run"):
        prepare(args.exam)
    if args.command in ("match","run"):
        match_all(args.max_batches)
    if args.command == "stage":
        if not args.file:
            parser.error("stage requires --file")
        stage(args.file)
    if args.command == "publish":
        publish()
    print(json.dumps(db("select private.ne_vocab_import_report();"), ensure_ascii=False, indent=2))

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("Import stopped: " + str(exc), file=sys.stderr)
        sys.exit(1)
