#!/usr/bin/env python3
"""シーズン1（2026-12-25〜）の装備データを、アウかるの自動最適化のデータから書き写しファイル（tools/observed/）にする。

使い方:
  curl -o catalog.json 'https://mhnowcalc.com/mhocalc/equip-optimizer-auto.php?lang=ja&esou_catalog=1'
  python3 tools/import_aukaru_season.py catalog.json 2026-12-26
  python3 tools/apply_observed.py

書き出すもの:
  armor_<日付>_s1.json    全防具のレア15のスキル（1部位に1つ付く）・新しい防具シリーズ・新しいスキル・強化上限
  weapons_<日付>_s1.json  武器のレア15の数値・これまで無かった武器（属性が 火/水/氷/雷/龍 のもの）

- アウかるの新しい防具・武器の名前は仮のもの（ヴォルガ、王刀【雷切】など）があるので、GameWith に載っているゲーム内の名前に直す（NAME・SERIES）
- まだ作れないもの（1月に出るモンスターの装備、シーズン1の鋭精武器）は HOLD に入れておき、出たら外す
"""
import collections, json, pathlib, re, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'https://mhnowcalc.com/mhocalc/equipment-collected.php'
MAX = 15
SLOT = {'head': 'head', 'chest': 'body', 'arms': 'arm', 'waist': 'waist', 'legs': 'leg'}
EL = {'fire': '火', 'water': '水', 'ice': '氷', 'thunder': '雷', 'dragon': '龍'}
nfkc = lambda s: unicodedata.normalize('NFKC', s)
# うしろのローマ数字（ジャグラスヘルムⅠ など）を外す
bare = lambda s: re.sub(r'(?:I|II|III|IV|V|VI|VII|VIII|IX|X)$', '', nfkc(s)).strip()
same = lambda s: bare(s).replace('グリーブ', 'グリーヴ')

# 新しい防具シリーズ：アウかるのシリーズ名 → ゲーム内の名前・部位名の直し・モンスター・セット効果の名前（GameWith 2026-12-26 で確認）
SERIES = {
    '岩賊竜シリーズ': {'name': 'ガマル', 'monster': 'ドドガマル', 'set': '岩賊竜の倹約', 'ren': {}},
    '溶岩竜シリーズ': {'name': 'ラヴァ', 'monster': 'ヴォルガノス', 'set': '溶岩竜の再燃', 'ren': {'ヴォルガ': 'ラヴァ'}},
    '雷狼竜シリーズ': {'name': 'ジンオウ', 'monster': 'ジンオウガ', 'set': '雷狼竜の威震', 'ren': {}},
}
NAME = {
    'ディアブロヘルム': 'ディアブロスヘルム',
    '溶岩の炎剣': 'ラヴァブレイズ', '溶岩の旋風': 'ラヴァサイクロン',
    '王刀【雷切】': '王刀ライキリ', '王弓【遠雷】': '王弓エンライ', '王双刃【雷神】': '王双刃ハタタカミ',
    '王砲【雷弩】': '王砲ライゴウ', '王鎚【神雷】': '王鎚カミナリ', '王盾斧【雷紋】': '王盾斧ライモン',
}
# まだ作れないモンスター・武器（融光種ドドガマルは 2027-01-10 から。シーズン1の鋭精武器は 12/31 ごろの「輝き伏せるルガ・エアルダ」から）
HOLD = {'融光種ドドガマル', 'S1覚醒武器（固有効果・覚醒枠は計算対象外）'}
# 融光種ディアブロス亜種などは monsters.json に解放ランクが無いので、防具と同じ冒険ランクから作れることにする
MIN_RANK = {'ディアブロス亜種': 55, '融光種リオレイア亜種': 55, '融光種ラドバルキン': 55, '融光種レイギエナ': 55, '融光種リオレウス': 55,
            '融光種ディアブロス亜種': 56, 'ドドガマル': 56, 'ヴォルガノス': 56, 'ジンオウガ': 56}


def skill_rows(cat, ours):
    """防具のレア15で付く新しいスキル（最大Lv6）を、skills.json の形にする"""
    used = {k for e in cat['equipment'] if e['kind'] == 'armor' for r in e['ranks'] for k in r['skills']}
    out = []
    for k in sorted(used):
        s = cat['skills'][k]
        if nfkc(s['name']) in ours:
            continue
        levels = []
        for lv, x in sorted(s['levels'].items(), key=lambda t: int(t[0])):
            pct = flat = 0
            flat_el = None
            for e in x.get('effects') or []:
                v = e['value'] * (e.get('maxStacks') or 1)  # 重ねがけは最大まで重ねた値
                if e['field'] in ('damageBonus', 'elementBonus'):
                    pct += v
                elif e['field'] == 'elementAttack':
                    flat += v; flat_el = EL[e['element']]
            row = {'lv': int(lv), 'effect': x['description'], 'value': float(pct), 'valueYuko': float(pct), 'pct': float(pct), 'pctYuko': float(pct), 'flat': flat}
            if flat_el:
                row['flatEl'] = flat_el  # この属性の武器のときだけ
            levels.append(row)
        fire = any(l['pct'] for l in levels)
        out.append({'name': s['name'], 'category': '火力' if fire else '快適', 'weapon': None, 'maxLv': s['max'], 'season': 'S1', 'levels': levels})
    return out


def main(src, date):
    cat = json.loads(pathlib.Path(src).read_text(encoding='utf-8'))
    data = lambda n: json.loads((ROOT / 'data' / f'{n}.json').read_text(encoding='utf-8'))
    armor, skills, weapons = data('armor'), data('skills'), data('weapons')
    label = f'アウかる（mhnowcalc.com）の装備データ（{date}・シーズン1）'
    sname = {}
    ours_sk = {nfkc(s['name']): s['name'] for s in skills['skills'] if s.get('season') != 'S1'}
    for k, s in cat['skills'].items():
        sname[k] = ours_sk.get(nfkc(s['name']), s['name'])
    pieces = {same(p['name']): p for s in armor['series'] for p in s['pieces']}

    # ---- 防具
    patches, new, missing = [], collections.OrderedDict(), []
    for e in cat['equipment']:
        if e['kind'] != 'armor':
            continue
        ranks = {r['rarity']: r for r in e['ranks']}
        s = SERIES.get(e['series'])
        nm = NAME.get(bare(e['name']), bare(e['name']))
        if s:
            for a, b in s['ren'].items(): nm = nm.replace(a, b)
            lo = min(ranks)
            rows = [{'name': sname[k], 'lv': v} for k, v in ranks[lo]['skills'].items()]
            for r in sorted(ranks):
                if r > lo:
                    rows += [{'name': sname[k], 'lv': v, 'rarity': r} for k, v in ranks[r]['skills'].items() if ranks[r - 1]['skills'].get(k) != v]
            new.setdefault(e['series'], []).append({'part': SLOT[e['slot']], 'name': nm, 'baseRarity': lo, 'maxRarity': max(ranks), 'skills': rows})
            continue
        p = pieces.get(same(nm))
        if not p:
            missing.append(e['name']); continue
        if MAX in ranks:
            a, b = ranks[MAX - 1]['skills'], ranks[MAX]['skills']
            patches.append({'piece': p['name'], 'rarity': MAX, 'skills': {sname[k]: v for k, v in b.items() if a.get(k) != v}})
    series = [{
        'name': SERIES[k]['name'], 'set': SERIES[k]['set'],
        'gate': {'type': 'rank', 'rank': 56, 'observed': False, 'monsters': [SERIES[k]['monster']], 'note': 'シーズン1で追加。生産レア14なので冒険ランク56から'},
        'pieces': ps} for k, ps in new.items()]
    sets = []
    for e in cat['equipment']:
        s = SERIES.get(e.get('series'))
        if e['kind'] == 'armor' and s and not any(x['name'] == s['set'] for x in sets):
            st = cat['armorSets'][e['ranks'][0]['sets'][0]]['stages'][0]
            sk, lv = next(iter(st['skills'].items()))
            sets.append({'name': s['set'], 'bonuses': [{'pieces': st['count'], 'skill': sname[sk], 'lv': lv, 'effect': f'{sname[sk]}+{lv}'}]})
    obs = {
        'observedAt': date, 'label': label,
        'how': 'アウかるの自動最適化ページのデータ（装備・スキル）から、レア15で付くスキルと新しいシリーズを抜き出した（tools/import_aukaru_season.py）。新しいシリーズの名前・セット効果の名前と、レア15のスキルの一部は GameWith の防具ページで照合した。レア15は冒険ランク56（レア14と同じ）から。レア16は 2027-01-10、レア17は 2027-01-17 から（まだ入れていない）。シーズン1が終わるとレア14に戻る',
        'rankCap': [[56, MAX]], 'skills': skill_rows(cat, ours_sk), 'sets': sets, 'armorSeries': series, 'piecePatches': patches,
    }
    f = ROOT / 'tools' / 'observed' / f"armor_{date.replace('-', '')}_s1.json"
    f.write_text(json.dumps(obs, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{f.name}: 直す部位 {len(patches)}・新シリーズ {[s["name"] for s in series]}・新スキル {len(obs["skills"])}・見つからない部位 {missing}')

    # ---- 武器
    norm = lambda s: (lambda m: f'{m.group(1)}・{m.group(2)}' if m else bare(s))(re.match(r'^(.*)[（(](火|水|氷|雷|龍)[）)]$', bare(s)))
    # 前にこのスクリプトで足した武器（sourceUrl がアウかる）は数えない。何度実行しても同じ結果になる
    mine = {norm(w['name']): w for w in weapons['weapons'] if w.get('sourceUrl') != URL}
    stats, add = {}, []
    for e in cat['equipment']:
        if e['kind'] != 'weapon' or e['series'] in HOLD:
            continue
        groups = collections.OrderedDict()  # レアで名前が変わる武器は、名前ごとに分ける（これまでのデータと同じ）
        for r in e['ranks']:
            el = {k: v for k, v in r['stats']['elementAttack'].items() if v}
            if len(el) != 1 or not r['stats']['physicalAttack']:
                continue  # 無属性・状態異常は対象外
            k, v = next(iter(el.items()))
            nm = NAME.get(bare(r['name']), bare(r['name']))
            groups.setdefault(nm, {'el': EL[k], 'stats': {}})['stats'][str(r['rarity'])] = {'attack': r['stats']['physicalAttack'], 'element': v, 'affinity': r['stats']['affinity'] or 0}
        first = next(iter(groups), None)
        for nm, g in groups.items():
            w = mine.get(norm(nm))
            if w:
                if w['element'] == g['el'] and str(MAX) in g['stats']:
                    stats[w['name']] = {'maxRarity': MAX, 'stats': {str(MAX): g['stats'][str(MAX)]}}
                continue
            rs = sorted(map(int, g['stats']))
            mon = e['series']
            row = {'name': nm, 'type': e['typeName'], 'element': g['el'], 'baseRarity': rs[0], 'maxRarity': rs[-1],
                   'stats': {str(r): g['stats'][str(r)] for r in rs}, 'affinity': g['stats'][str(rs[0])]['affinity'], 'monsters': [mon],
                   'guild': False, 'yuko': mon.startswith('融光種'), 'derived': nm != first, 'derivesFrom': None if nm == first else first,
                   'sourceUrl': URL}
            if mon in MIN_RANK:
                row['minRank'] = MIN_RANK[mon]
            add.append(row)
    f = ROOT / 'tools' / 'observed' / f"weapons_{date.replace('-', '')}_s1.json"
    f.write_text(json.dumps({'observedAt': date, 'label': label,
        'how': 'アウかるの自動最適化ページの武器データ（レアごとの名前・攻撃力・属性値・会心率）から、レア15の数値と、これまで無かった武器を抜き出した（tools/import_aukaru_season.py）。無属性・状態異常の武器は対象外。鋭精武器（ルガ・エアルダ）はレア14までで、「S0シーズン限定」の極意・覚醒はシーズン1で無効（Game8 839554・GameWith 575991・アウかる速報 12/18）',
        'weaponPatches': {w['name']: {'past': 'S0', 'yukoBonus': 0} for w in weapons['weapons'] if w.get('apex') and w['monsters'] == ['ルガ・エアルダ']},
        'weaponStats': stats, 'weapons': add}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{f.name}: レア15を足す {len(stats)}・新しい武器 {len(add)}', collections.Counter(w['monsters'][0] for w in add))


if __name__ == '__main__':
    main(*sys.argv[1:3])
