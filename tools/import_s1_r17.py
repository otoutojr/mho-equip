#!/usr/bin/env python3
"""シーズン1のレア16・17で防具に付くスキルを作る → tools/observed/armor_20261226_s1_r17.json

使い方: python3 tools/import_s1_r17.py <部位ごとのS1スキル.json> [--check]
  入力  {防具名: [S1スキル名, …]}（mhobuilds.com の「S1の新スキルと付く防具」を、部位ごとに日本語名へ並べ直したもの）

決め方（レア15の中身はアウかるのデータ、tools/observed/armor_20261226_s1.json）
  - 防具はレア15・16・17で1段ずつ、合計3段スキルが増える
  - 付くスキルの種類は入力のとおり。種類が3つなら1段ずつ。火力1つ＋補助1つなら、火力が2段・補助が1段
  - レア15が補助で、残りが火力だけなら、レア16で Lv1・レア17で Lv2（順番が1通りに決まる）
  - それ以外は、16と17のどちらで付くか分からないので、レア17で付くことにする（レア16は少なめに出る）
検算: Game8 のミドリの「レア17装備」2セットの合計Lvと、S1スキルが1つ残らず合うこと（合わなければ書き出さない）
"""
import json, pathlib, sys, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tools' / 'observed' / 'armor_20261226_s1_r17.json'
GAME8 = [
    (['融光種リオハートヘルム', '融光種リオハートメイル', 'ランゴアーム', 'ラヴァコイル', '融光種カガチグリーヴ'],
     {'協力カウンター': 6, '息継ぎ': 2, '鼓舞術': 2, '戦意高揚': 2, '磐石': 1, '奮激': 1}),
    (['融光種リオハートヘルム', '融光種リオハートメイル', '融光種レウスアーム', 'ジャナフコイル', 'ラヴァグリーヴ'],
     {'炎の奔流': 6, '戦意高揚': 4, '鼓舞術': 2, '息継ぎ': 1, '磐石': 1}),
]


def main():
    table = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
    armor = json.loads((ROOT / 'data' / 'armor.json').read_text(encoding='utf-8'))
    skills = {s['name']: s for s in json.loads((ROOT / 'data' / 'skills.json').read_text(encoding='utf-8'))['skills']}
    pieces = {p['name']: p for s in armor['series'] for p in s['pieces']}
    s1 = lambda n: skills[n].get('season') == 'S1'
    fire = lambda n: skills[n]['category'] == '火力'
    patches, final, bad = [], {}, []
    for name, kinds in table.items():
        r15 = {k['name']: k['lv'] for k in pieces[name]['skills'] if k.get('rarity') == 15}
        if len(r15) != 1 or any(s1(k) and k not in kinds for k in r15):
            bad.append(f'{name}: レア15 {r15} と一覧 {kinds} が合わない'); continue
        first = next(iter(r15))
        new = [k for k in kinds if k not in r15]
        dmg = [k for k in kinds if fire(k)]
        at = {16: {}, 17: {k: 1 for k in new}}
        left = 2 - len(new)
        if left < 0 or len(dmg) > 1:
            bad.append(f'{name}: 段の数が合わない {r15} {kinds}'); continue
        if left == 1 and dmg and len(kinds) == 2:  # 火力1つ＋補助1つ
            at[17][dmg[0]] = 2
            if first != dmg[0]: at[16][dmg[0]] = 1
        for r in (16, 17):
            if at[r]: patches.append({'piece': name, 'rarity': r, 'skills': at[r]})
        final[name] = {**{k: 1 for k in r15 if s1(k)}, **at[17]}
    for ps, want in GAME8:
        tot = collections.Counter()
        for p in ps: tot.update(final[p])
        if dict(tot) != want: bad.append(f'Game8のレア17装備と合わない: {dict(tot)} / {want}')
    print(f'防具 {len(final)}部位・書き足し {len(patches)}件・食い違い {len(bad)}件')
    for b in bad: print('  !!', b)
    if bad or '--check' in sys.argv: return len(bad)
    OUT.write_text(json.dumps({
        'observedAt': '2026-12-26',
        'label': 'S1のレア16・17（mhobuilds.com のスキル別防具一覧・Game8のレア17装備で検算）',
        'how': 'tools/import_s1_r17.py の説明のとおり。レア16は 2027-01-10、レア17は 2027-01-17 から。武器のレア16・17の数値はまだ出ていない',
        'piecePatches': patches}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return 0


sys.exit(1 if main() else 0)
