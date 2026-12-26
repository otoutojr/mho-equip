#!/usr/bin/env python3
"""攻略サイトの生データが手元に無いとき、キャラのモデル（tools/make_models.py）だけを data/characters.json に入れ直す。

使い方: python3 tools/patch_characters.py
  - スキルの数値は data/skills.json のものを使う。先に tools/apply_observed.py を実行しておく
  - 新しいキャラ（ユーミアなど）は最後に足す。もとからあるキャラの「できること（mechanics）」はそのまま残す
"""
import datetime, json, pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.argv = sys.argv[:1]
sys.path.insert(0, str(ROOT / 'tools'))
import build_data

with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d) / 'models.json'
    subprocess.run([sys.executable, str(ROOT / 'tools' / 'make_models.py'), str(f)], check=True, stdout=subprocess.DEVNULL)
    models = json.loads(f.read_text(encoding='utf-8'))
path = ROOT / 'data' / 'characters.json'
doc = json.loads(path.read_text(encoding='utf-8'))
skills = {s['name']: s for s in json.loads((ROOT / 'data' / 'skills.json').read_text(encoding='utf-8'))['skills']}
build_data.load = lambda name: models if name == 'models.json' else None
raw = {'characters': [{'id': c['id'], 'mechanics': c['mechanics'], 'rarity': c['rarity']} for c in doc['characters']]}
doc['characters'] = build_data.build_characters(raw, skills, {})
doc['updated'] = datetime.date.today().isoformat()
path.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding='utf-8')
print('characters.json:', len(doc['characters']), 'キャラ')
