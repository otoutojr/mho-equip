#!/usr/bin/env python3
"""キャラごとのダメージモデル（models.json）を書き出す。

モデルの考え方：
  倍率 = Π(1 + 効果% × 発動している割合(uptime) × 乗るダメージの割合(share))
  属性ダメージUP は elemUpShare（既定 ELEM_UP_SHARE）の割合で乗る。
    最初は「属性ダメージの割合(elementShare≒0.35)」だけに乗るとしていたが、それだと Game8 の終盤装備
    （全武器種・全属性で属性ダメージUP Lv7＋武器種スキル）と全く合わなかった。
    1.2 にすると Game8 の終盤装備（レア8〜10）を主人公の太刀・双剣・ランス・弓・ハンマー・チャアクでほぼ部位まで再現できたので、この値を使う。
  会心率+X% は「1%あたりの期待ダメージ増(critPerPct)」に換算（会心倍率1.25想定で0.25%、主人公・ミドリはコアパッシブで+0.25%）
  属性攻撃力+N はキャラの属性攻撃力(weaponElement≒ランク40台で600想定。コアパッシブの閾値1500から逆算)に対する割合 × elementShare
出典・想定は各スキルに書き、サイトの「狙うスキルと根拠」に表示する。
"""
import json, pathlib, sys

OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].endswith('.json') else pathlib.Path('/tmp/claude-0/-home-claude/094b7c7b-727a-5a9e-9d7d-7a958be863c9/scratchpad/data/models.json')

GW = 'GameWith'; G8 = 'Game8'; GR = 'Gamerch'; AL = 'アルテマ'; GAI = 'gamewith.ai'

def dmg(uptime, share=1.0, tier='S', lv=None, reason='', sources=(), assumption=''):
    return {'kind': 'dmg', 'uptime': uptime, 'share': share, 'tier': tier, 'targetLv': lv, 'reason': reason, 'sources': list(sources), 'assumption': assumption}
def elem(tier='S', lv=7, reason='属性ダメージ部分に乗る。融光種相手は効果が2倍以上', sources=(G8, GW), assumption='', core=0.0):
    # core: コアパッシブが「属性ダメージ1%→与ダメ+X%」のキャラは総ダメージにも乗る
    return {'kind': 'element', 'tier': tier, 'targetLv': lv, 'reason': reason, 'sources': list(sources), 'assumption': assumption, 'core': core}
def crit(uptime=1.0, tier='A', lv=None, reason='会心率UP', sources=(), assumption=''):
    return {'kind': 'crit', 'uptime': uptime, 'tier': tier, 'targetLv': lv, 'reason': reason, 'sources': list(sources), 'assumption': assumption}
def elemcrit(tier='B', lv=3, reason='会心時の属性ダメージUP', sources=(G8,), assumption='会心率30%想定'):
    return {'kind': 'elemCrit', 'tier': tier, 'targetLv': lv, 'reason': reason, 'sources': list(sources), 'assumption': assumption}
def proc(uptime, chance=0.75, tier='B', lv=None, reason='', sources=(), assumption=''):
    return {'kind': 'proc', 'uptime': uptime, 'chance': chance, 'tier': tier, 'targetLv': lv, 'reason': reason, 'sources': list(sources), 'assumption': assumption}
def fixed(value, tier='A', reason='', sources=(), assumption=''):
    # 効果に数値が無いスキル（弾導強化など）を「Lvあたり value の与ダメ増」とみなす
    return {'kind': 'fixed', 'value': value, 'tier': tier, 'targetLv': 1, 'reason': reason, 'sources': list(sources), 'assumption': assumption}
RANGE = fixed(0.05, 'A', '最大威力になる距離が短くなる＝クリティカル距離で当てやすい。Game8 の水・氷・龍弓の終盤装備、GameWith の弓「快適さ重視」が採用。使っている人の体感でも積むと強い',
              (G8, GW, 'プレイ体感'), '適正距離で当たる割合が増える分を与ダメ+5%とみなす')
def tiny(reason='快適スキル（火力には直接乗らない）', sources=()):
    return {'kind': 'flat', 'value': 0.02, 'tier': 'C', 'targetLv': 1, 'reason': reason, 'sources': list(sources), 'assumption': '同点のときだけ優先', 'fallback': 0.2}

# 気力変換の発動条件は「スタミナを消費する攻撃スキルを使用すると、その攻撃の与ダメージが増加する」（アウかるのスキル説明）。
# 弓はスキル1〜3がスタミナを使う（GameWith・Gamerch・アルテマの弓のページ）ので、乗るのはスキル攻撃の分＝弓スキル強化と同じ割合と見る
# （2026-11-21 に 85% から変更。通常攻撃の連射にも乗るなら、これより高い）
KIRYOKU_BOW = 'スタミナを使う攻撃スキルの与ダメUP。弓はスキル1〜3がスタミナを使うので、スキル攻撃の分（弓スキル強化と同じ割合）に乗るとみなす'

CRIT_HERO = 0.005   # 会心倍率1.25（Game8 EN明記）+ コアパッシブ(会心率1%→+0.25%、上限22.5%)
CRIT_BASE = 0.0025  # 会心倍率1.25のみ

def hero_common():
    return {
        '{属性}属性ダメージUP': elem(reason='主人公は属性特化前提なので武器属性のダメージUPが軸。Game8終盤は全武器でLv7', sources=(G8, GW, GR)),
        '洞察': crit(1.0, 'A', 3, '会心率UP。主人公はコアパッシブで会心率1%が与ダメ+0.25%になる', (GW, G8, GR), '会心率1%＝期待ダメージ+0.5%'),
        '弱点攻撃': crit(0.65, 'A', 3, '弱点部位を攻撃したときの会心率UP', (G8, GW), '弱点部位に当てる割合65%'),
        '会心撃【属性】': elemcrit(),
    }

models = {}

models['hero_hbg'] = {
    'name': '主人公（ヘビィ）', 'weapon': 'ヘビィボウガン',
    'note': '機関竜弾（50発の連射）と通常弾・徹甲榴弾が主力。4サイト中3サイトが主人公最強武器種SS。属性特化が乗る属性武器で使う前提。',
    'sources': [{'title': 'GameWith ヘビィ最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584348'}, {'title': 'Game8 主人公(ヘビィ)', 'url': 'https://game8.jp/mhoutlanders/785410'}, {'title': 'Gamerch 主人公', 'url': 'https://gamerch.com/mho'}, {'title': 'アルテマ', 'url': 'https://altema.jp/'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        'リロード強化': dmg(0.9, 1.0, 'S', 7, 'リロード後30秒 与ダメUP。マガジンを撃ち切るたび・ジャストガードの自動リロードでも更新され、30秒と長いのでほぼ切れない。Game8は「どの属性でも活躍できる」として中盤〜終盤の主軸、終盤最強装備はLv7', (G8, GW, GR, 'プレイ体感'), '発動率90%'),
        '連撃強化': dmg(0.55, 1.0, 'A', 7, '3秒以内5ヒットで12秒 与ダメUP。機関竜弾・散弾中は維持できるが、徹甲榴弾・斬裂弾（裂破）と貫通弾では発動せず、通常弾の単発撃ちでは条件を満たしにくい', (G8,), '発動率55%（機関竜弾・散弾を撃っている時間）'),
        '弩弾強化': dmg(1.0, 0.45, 'A', 4, '通常弾・散弾・貫通弾のダメージUP。機関竜弾・強力弾には乗らない', (GR, GW), '通常弾系が総ダメージの45%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (GW, GR, AL), '怒り中50%'),
        'ポテンシャル解放': crit(0.65, 'B', 3, '開始90秒後から会心率UP', (GW,), '狩猟時間の65%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (G8,), '破壊済み部位を狙う割合50%'),
        '徹底追撃': dmg(0.4, 1.0, 'B', 3, 'のけぞり・制圧後15秒 与ダメUP', (G8, GW), '発動率40%'),
        '防御反撃': dmg(0.3, 1.0, 'C', 3, 'ジャストガード後30秒 与ダメUP', (GW,), '発動率30%'),
        'ガードテクニック': tiny('ガードのけぞり軽減。快適', (G8, GW, GR)),
    }},
}

models['hero_ls'] = {
    'name': '主人公（太刀）', 'weapon': '太刀',
    'note': '気刃兜割ループと居合抜刀が主力。練気ゲージ上げが前提なので「練気をまといし刃」は全サイト採用。',
    'sources': [{'title': 'GameWith 太刀最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584269'}, {'title': 'Game8 主人公(太刀)', 'url': 'https://game8.jp/mhoutlanders/785412'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        '練気をまといし刃': dmg(0.8, 1.0, 'S', 4, '練気ゲージ段階上昇で30秒 与ダメUP。太刀の立ち回りで常時更新しやすい', (GW, G8, GR, AL, GAI), '発動率80%'),
        '抜刀一閃': dmg(0.6, 1.0, 'S', 7, '抜刀攻撃後30秒 与ダメUP。特殊納刀→居合抜刀を繰り返せば高稼働', (GW, GR, AL), '発動率60%'),
        '回避強化': dmg(0.5, 1.0, 'A', 7, 'ジャスト回避後20秒 与ダメUP。見切り斬り主体なら高稼働', (G8, GW), '発動率50%'),
        '連撃強化': dmg(0.5, 1.0, 'A', 7, '兜割ループ中は維持できる', (GW, G8, GR), '発動率50%'),
        '本気': tiny('攻撃が弾かれなくなる', (G8,)),
    }},
}

models['hero_gs'] = {
    'name': '主人公（大剣）', 'weapon': '大剣',
    'note': '真・溜め斬り〜本気斬りが主力。溜め強化は5サイト全てが採用。',
    'sources': [{'title': 'GameWith 大剣最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584088'}, {'title': 'Game8 主人公(大剣)', 'url': 'https://game8.jp/mhoutlanders/785407'}],
    'model': {'elementShare': 0.3, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        '溜め強化': dmg(0.8, 1.0, 'S', 7, '溜め攻撃命中で15秒 与ダメUP。大剣は溜め斬りが主軸なのでほぼ常時', (GW, G8, GR, AL, GAI), '発動率80%'),
        '破砕': dmg(0.65, 1.0, 'A', 4, '大剣でひるませる／部位破壊で60秒 与ダメUP（GameWith表記は破撃）', (GW, G8, GR), '発動率65%'),
        '剛勢': dmg(0.4, 1.0, 'B', 7, 'タックル中の被弾（剛猛）後30秒 与ダメUP', (GW, G8), '発動率40%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (G8, GW, GR), '破壊済み部位を狙う割合50%'),
        '破壊王': tiny('部位破壊しやすくなる（破砕の発動補助）', (GW, G8)),
    }},
}

models['hero_db'] = {
    'name': '主人公（双剣）', 'weapon': '双剣',
    'note': '鬼人化中の乱舞が主力。手数が多いので連撃強化はどのコンボでも発動。',
    'sources': [{'title': 'GameWith 双剣最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584255'}, {'title': 'Game8 主人公(双剣)', 'url': 'https://game8.jp/mhoutlanders/785408'}],
    'model': {'elementShare': 0.4, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        '連撃強化': dmg(0.9, 1.0, 'S', 7, '3秒以内5ヒットで与ダメUP。双剣は常時発動', (GW, G8, GR), '発動率90%'),
        '鬼人の修羅': dmg(0.6, 1.0, 'S', 4, '鬼人化中 与ダメUP＋属性攻撃力+25', (GW, GR, G8, AL), '鬼人化中60%'),
        '本気': tiny('攻撃が弾かれなくなる', (G8, GR)),
    }},
}

models['hero_lance'] = {
    'name': '主人公（ランス）', 'weapon': 'ランス',
    'note': '溜めカウンター・突進・ジャストガード反撃が主力。',
    'sources': [{'title': 'GameWith ランス最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584268'}, {'title': 'Game8 主人公(ランス)', 'url': 'https://game8.jp/mhoutlanders/785409'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        '貫突': dmg(0.8, 1.0, 'S', 4, '同じ部位に8秒以内3回命中で30秒 与ダメUP。突きを当て続ければ常時更新', (GW, G8, GR), '発動率80%'),
        '防御反撃': dmg(0.55, 1.0, 'S', 7, 'ジャストガード成功後30秒 与ダメUP', (GW, G8, GR, AL), '発動率55%'),
        '溜め強化': dmg(0.45, 1.0, 'A', 7, '溜めカウンター命中で15秒 与ダメUP', (GW,), '発動率45%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (GW, GR, AL, G8), '怒り中50%'),
        '連撃強化': dmg(0.35, 1.0, 'C', 7, '溜め突進の連撃で発動できる', (), '発動率35%'),
        'ガードテクニック': tiny('ガードのけぞり軽減・スタミナ軽減', (GR, G8, GW)),
    }},
}

models['hero_hammer'] = {
    'name': '主人公（ハンマー）', 'weapon': 'ハンマー',
    'note': '溜め攻撃と叩きつけコンボが主力。頭を殴る武器なので気絶値関連の威震も乗る。',
    'sources': [{'title': 'GameWith ハンマー最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584350'}, {'title': 'Game8 主人公(ハンマー)', 'url': 'https://game8.jp/mhoutlanders/833436'}],
    'model': {'elementShare': 0.3, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        '溜め強化': dmg(0.8, 1.0, 'S', 7, '溜め攻撃命中で15秒 与ダメUP。ハンマーは溜めが主軸', (GW, G8, GR, GAI), '発動率80%'),
        '気力変換': dmg(1.0, 0.7, 'A', 7, 'スタミナを消費する攻撃の与ダメUP（溜め・剛攻撃）', (GW, G8), 'スタミナ消費攻撃が総ダメージの70%'),
        '威震': dmg(0.6, 1.0, 'A', 4, '打撃で気絶値を蓄積すると15秒 与ダメUP', (GR, GW), '発動率60%'),
        '破壊王': tiny('部位破壊しやすくなる', (GW, GR)),
    }},
}

models['hero_cb'] = {
    'name': '主人公（チャアク）', 'weapon': 'チャージアックス',
    'note': '斧強化状態の斧モード連続攻撃と超高出力が主力。変形強化は5サイト全て採用。',
    'sources': [{'title': 'GameWith チャアク最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584349'}, {'title': 'Game8 主人公(チャアク)', 'url': 'https://game8.jp/mhoutlanders/833437'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        '変形強化': dmg(0.9, 1.0, 'S', 4, '武器変形で60秒 与ダメUP＋属性攻撃力+25。60秒以内に変形し続ければ常時', (GW, G8, GR, AL, GAI), '発動率90%'),
        'チャージ準備': dmg(0.5, 1.0, 'A', 7, 'スタミナ満タンを5秒維持で与ダメUP。チャアクはスタミナ消費が少ない（Gamerchのみ採用）', (GR,), '発動率50%'),
        '連撃強化': dmg(0.5, 1.0, 'A', 7, '斧強化状態の斧モードで条件を満たせる', (GW,), '発動率50%'),
        '徹底追撃': dmg(0.4, 1.0, 'B', 3, 'のけぞり・制圧後15秒 与ダメUP', (G8, GW, GR), '発動率40%'),
        '高圧ガード': tiny('融光種狂暴化時の防御UP', (GW,)),
    }},
}

models['hero_bow'] = {
    'name': '主人公（弓）', 'weapon': '弓',
    'note': '剛射・溜め射撃・千竜追射が主力。弓スキル強化は条件なしで常時。',
    'sources': [{'title': 'GameWith 弓最強装備', 'url': 'https://gamewith.jp/mhoutlanders/584347'}, {'title': 'Game8 主人公(弓)', 'url': 'https://game8.jp/mhoutlanders/785411'}],
    'model': {'elementShare': 0.4, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.3, 'skills': {
        **hero_common(),
        '弓スキル強化': dmg(1.0, 0.9, 'S', 4, '弓のスキル1〜3（ステップ射撃・剛射・曲射・千竜追射）のダメージUP。Game8・GameWith の主人公弓の装備は全部 Lv4', (GW, G8, GR), 'スキル攻撃が総ダメージの90%'),
        '溜め強射': dmg(0.45, 1.0, 'A', 7, '溜め段階を維持している間 与ダメUP。攻撃を中断すると溜め段階が戻る。Game8 終盤装備は不採用、GameWith 汎用は Lv2', (GR, GW, AL, G8, GAI), '発動率45%'),
        '気力変換': dmg(1.0, 0.6, 'A', 7, 'スタミナ消費攻撃の与ダメUP。GameWith 汎用は Lv2、Game8 終盤装備は不採用', (GW, GR), 'スタミナ消費攻撃が総ダメージの60%'),
        '一撃貫通': dmg(1.0, 0.25, 'B', 7, '貫通矢（千竜追射など）の与ダメUP', (G8,), '貫通矢が総ダメージの25%'),
        '連撃強化': dmg(0.5, 1.0, 'B', 7, '連射・曲射の多段ヒット（連撃ダメージ）で発動できる。貫通矢では不発', (), '発動率50%（要検証）'),
        '無垢': dmg(0.4, 1.0, 'B', 3, '体力満タン時 与ダメUP', (GW, G8), '満タン維持40%'),
        'ポテンシャル解放': crit(0.65, 'B', 3, '開始90秒後から会心率UP', (GW, G8, GR), '狩猟時間の65%'),
        '弾導強化': RANGE,
    }},
}

# ---------------- 固有キャラ ----------------
models['pepe'] = {
    'name': 'ペペ', 'weapon': 'ヘビィボウガン', 'element': '水', 'type': '巧作', 'rarity': 'SSR',
    'note': '全弾が散弾扱い。滞空中の火力マシマシ（135%）・スカイバースト（75%）が主力。コアパッシブで水属性ダメージ1%につき敵の被ダメ+0.15%（上限15%）。',
    'sources': [{'title': 'Game8 ペペ', 'url': 'https://game8.jp/mhoutlanders/784185'}, {'title': 'GameWith ペペ', 'url': 'https://gamewith.jp/mhoutlanders/561564'}, {'title': 'Game8 滞空', 'url': 'https://game8.jp/mhoutlanders/838933'}],
    'model': {'elementShare': 0.4, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.2, 'skills': {
        '滞空': dmg(0.9, 1.0, 'S', 7, '滞空攻撃すべて（火力マシマシ・スカイバースト・プランジスマッシュ）に乗る', (G8, GW, AL), '滞空中90%'),
        '連撃強化': dmg(0.8, 1.0, 'S', 7, '散弾の連続ヒットで3秒5ヒットを簡単に満たせる。GameWith「滞空よりも連撃強化がペペにとって維持しやすい」', (GW,), '発動率80%'),
        '弩弾強化': dmg(1.0, 0.65, 'S', 4, '通常弾・散弾・貫通弾のダメージUP。射撃と火力マシマシに乗り、スカイバーストには乗らない', (G8, GW), '散弾系が総ダメージの65%'),
        '水属性ダメージUP': elem(reason='属性分に乗る。コアパッシブで水属性ダメージ1%→奥義で制圧した相手の被ダメ+0.15%（15秒）', sources=(G8, GW, AL, 'game8.co'), core=0.08),
        '洞察': crit(1.0, 'A', 3, '会心率UP', (GW,), '会心率1%＝期待ダメージ+0.25%'),
        '弱点攻撃': crit(0.6, 'B', 3, '弱点部位での会心率UP', (G8,), '弱点部位60%'),
        '会心撃【属性】': elemcrit(),
        '弾導強化': RANGE,
    }},
}

models['midori'] = {
    'name': 'ミドリ', 'weapon': '太刀', 'element': '火', 'type': '極撃', 'rarity': 'SSR',
    'note': '練気ゲージを上げて兜割で殴る火属性太刀。コアパッシブで会心率1%→与ダメ+0.25%（上限22.5%）。',
    'sources': [{'title': 'Game8 ミドリ', 'url': 'https://game8.jp/mhoutlanders/784183'}, {'title': 'GameWith ミドリ', 'url': 'https://gamewith.jp/mhoutlanders/577465'}],
    'model': {'elementShare': 0.4, 'weaponElement': 600, 'critPerPct': CRIT_HERO, 'critRate': 0.35, 'skills': {
        '火属性ダメージUP': elem(reason='最重要。序盤Lv3→終盤Lv7', sources=(G8, GW)),
        '練気をまといし刃': dmg(0.8, 1.0, 'S', 4, '練気ゲージ段階上昇で30秒 与ダメUP', (G8, GW), '発動率80%'),
        '抜刀一閃': dmg(0.6, 1.0, 'A', 7, '抜刀攻撃後30秒 与ダメUP。スキル3後に納刀するので再発動が容易', (GW, GR), '発動率60%'),
        '回避強化': dmg(0.5, 1.0, 'A', 7, 'ジャスト回避後20秒 与ダメUP', (GW,), '発動率50%'),
        '洞察': crit(1.0, 'A', 3, '会心率UP。コアパッシブで会心率がそのまま火力', (G8, GW), '会心率1%＝期待ダメージ+0.5%'),
        '弱点攻撃': crit(0.65, 'A', 3, '弱点部位での会心率UP', (G8,), '弱点部位65%'),
        '狩人の第六感': dmg(0.3, 1.0, 'B', 3, 'フィールドの罠使用後120秒 与ダメUP', (G8,), '発動率30%'),
        '本気': tiny('攻撃が弾かれなくなる', (G8,)),
    }},
}

models['luca'] = {
    'name': 'ルカ', 'weapon': '弓', 'element': '雷', 'type': '極撃', 'rarity': 'SSR',
    'note': '貫通矢主体の雷弓。コアパッシブで雷属性ダメージ1%→与ダメ+0.2%（上限22.5%）。貫通矢なので連撃強化は不発。',
    'sources': [{'title': 'Game8 ルカ', 'url': 'https://game8.jp/mhoutlanders/784187'}],
    'model': {'elementShare': 0.45, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '雷属性ダメージUP': elem(reason='コアパッシブで雷属性ダメージ1%→与ダメ+0.2%（上限22.5%）なので最優先', sources=(G8, GW, 'game8.co'), core=0.2),
        '弓スキル強化': dmg(1.0, 0.7, 'S', 4, '弓のスキル1〜3のダメージUP（常時）', (G8, GW), 'スキル攻撃が総ダメージの70%'),
        # 2026-11-22 に 50% から変更：発動条件（アウかる）と、GameWith のルカのページ（11/21更新）で「ほとんどの攻撃が貫通」と確認
        '一撃貫通': dmg(1.0, 0.8, 'S', 7, '1回の貫通攻撃で3回以上ダメージを与えると与ダメUP（アウかるのスキル説明）。ルカは固有特性で矢がすべて貫通し、溜め段階1〜4で3〜6回当たる。GameWith も溜め強射より優先して最大まで積んでいる',
                    (GW, 'アウかる'), '貫通攻撃が総ダメージの80%（3回当たらないときの分を割り引く）'),
        '溜め強射': dmg(0.7, 1.0, 'A', 7, '溜め段階維持中 与ダメUP', (GW,), '発動率70%'),
        '気力変換': dmg(1.0, 0.7, 'A', 7, KIRYOKU_BOW, (GW, GR, AL, 'アウかる'), 'スキル攻撃が総ダメージの70%（弓スキル強化と同じ見積もり）'),
        '無垢': dmg(0.4, 1.0, 'B', 3, '体力満タン時 与ダメUP', (G8,), '満タン維持40%'),
        '会心撃【属性】': elemcrit(),
        '弾導強化': RANGE,
    }},
}

models['cless'] = {
    'name': 'クレス', 'weapon': '双剣', 'element': '龍', 'type': '巧作', 'rarity': 'SSR',
    'note': '鬼人化中の乱舞で殴る龍属性双剣。固有特性で弱点部位の龍ダメージ+40%。コアパッシブで会心率1%→骨棘付きモンスターの被ダメ+0.2%（上限15%）。',
    'sources': [{'title': 'Game8 クレス', 'url': 'https://game8.jp/mhoutlanders/784186'}, {'title': 'GameWith クレス', 'url': 'https://gamewith.jp/mhoutlanders/559700'}],
    'model': {'elementShare': 0.4, 'weaponElement': 600, 'critPerPct': 0.0035, 'critRate': 0.3, 'skills': {
        '連撃強化': dmg(0.9, 1.0, 'S', 7, '双剣は常時発動', (G8, GW), '発動率90%'),
        '龍属性ダメージUP': elem(sources=(G8, GW)),
        '鬼人の修羅': dmg(0.6, 1.0, 'A', 4, '鬼人化中 与ダメUP', (G8, GW), '鬼人化中60%'),
        '弱点攻撃': crit(0.7, 'A', 3, '弱点部位での会心率UP。固有特性と相性', (G8,), '弱点部位70%'),
        '洞察': crit(1.0, 'B', 3, '会心率UP', (G8,), '会心率1%＝期待ダメージ+0.25%'),
        '会心撃【属性】': elemcrit(),
        '本気': tiny('攻撃が弾かれなくなる', (G8,)),
    }},
}

models['ensho'] = {
    'name': 'エンショウ', 'weapon': '大剣', 'element': '龍', 'type': '極撃', 'rarity': 'SSR',
    'note': '溜め斬りが主力の龍属性大剣。コアパッシブは属性ダメージ連動。',
    'sources': [{'title': 'Game8 エンショウ', 'url': 'https://game8.jp/mhoutlanders/784188'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '溜め強化': dmg(0.8, 1.0, 'S', 7, '溜め攻撃命中で15秒 与ダメUP', (G8, GW), '発動率80%'),
        '龍属性ダメージUP': elem(reason='コアパッシブで龍属性ダメージ1%→与ダメ+0.2%', sources=(G8, GW, 'game8.co'), core=0.2),
        '剛勢': dmg(0.5, 1.0, 'A', 7, '剛猛発動後30秒 与ダメUP。被弾前提の立ち回りなので主人公より高稼働（Game8終盤Lv5）', (G8, GW, AL), '発動率50%'),
        '滞空': dmg(1.0, 0.3, 'B', 7, '真・不屈狂斬り（509%）が滞空攻撃なら乗る。どの攻略サイトも未採用＝要検証', (), '滞空攻撃が総ダメージの30%（要検証）'),
        '破砕': dmg(0.6, 1.0, 'A', 4, 'ひるみ・部位破壊で60秒 与ダメUP', (GW,), '発動率60%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (G8,), '破壊済み部位50%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (G8,), '怒り中50%'),
        '破壊王': tiny('部位破壊しやすくなる', (G8,)),
    }},
}

models['akenia'] = {
    'name': 'アケニア', 'weapon': 'ランス', 'element': '龍', 'type': '支援', 'rarity': 'SSR',
    'note': 'ジャストガード反撃が主力の龍属性ランス。コアパッシブのシールド・会心バフは龍属性ダメージ連動。',
    'sources': [{'title': 'Game8 アケニア', 'url': 'https://game8.jp/mhoutlanders/784189'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '龍属性ダメージUP': elem(sources=(G8, GW)),
        '防御反撃': dmg(0.6, 1.0, 'S', 7, 'ジャストガード後30秒 与ダメUP', (G8, GW), '発動率60%'),
        '貫突': dmg(0.6, 1.0, 'A', 4, '同部位連続命中で30秒 与ダメUP', (G8, GW), '発動率60%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (G8,), '怒り中50%'),
        '剛勢': dmg(0.3, 1.0, 'B', 7, '剛猛後30秒 与ダメUP', (G8,), '発動率30%'),
        '会心撃【属性】': elemcrit(),
        'ガードテクニック': tiny('ガードのけぞり軽減', (G8,)),
    }},
}

models['lord'] = {
    'name': 'ロード', 'weapon': 'ハンマー', 'element': '氷', 'type': '極撃', 'rarity': 'SSR',
    'note': '溜め攻撃主体の氷属性ハンマー。',
    'sources': [{'title': 'Game8 ロード', 'url': 'https://game8.jp/mhoutlanders/833427'}],
    'model': {'elementShare': 0.3, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '溜め強化': dmg(0.8, 1.0, 'S', 7, '溜め攻撃命中で15秒 与ダメUP', (G8, GW), '発動率80%'),
        '氷属性ダメージUP': elem(reason='コアパッシブで氷属性ダメージ1%→与ダメ+0.2%', sources=(G8, GW, 'game8.co'), core=0.2),
        '気力変換': dmg(1.0, 0.7, 'A', 7, 'スタミナ消費攻撃の与ダメUP', (G8,), 'スタミナ消費攻撃70%'),
        '威震': dmg(0.6, 1.0, 'A', 4, '気絶値蓄積で15秒 与ダメUP', (G8,), '発動率60%'),
        'ポテンシャル解放': crit(0.65, 'B', 3, '開始90秒後から会心率UP', (G8,), '狩猟時間の65%'),
        '徹底追撃': dmg(0.4, 1.0, 'B', 3, 'スタン後15秒 与ダメUP', (G8, 'game8.co'), '発動率40%'),
        '破壊王': tiny('部位破壊しやすくなる', (G8, GW, GR)),
    }},
}

models['haze'] = {
    'name': 'ヘイズ', 'weapon': '双剣', 'element': '雷', 'type': '支援', 'rarity': 'SSR',
    'note': '雷属性双剣。攻略サイトに装備記事が少なく、双剣共通の推奨をベースにしている。',
    'sources': [{'title': 'Game8 ヘイズ', 'url': 'https://game8.jp/mhoutlanders/833873'}, {'title': 'アルテマ', 'url': 'https://altema.jp/'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '連撃強化': dmg(0.9, 1.0, 'S', 7, '双剣は常時発動', (GW,), '発動率90%'),
        '雷属性ダメージUP': elem(sources=(AL, GW)),
        '回避強化': dmg(0.5, 1.0, 'A', 4, '相殺（カウンター）で発動する与ダメUP。相殺を繰り返す立ち回りなら高稼働', ('game8.co', GR), '発動率50%'),
        '鬼人の修羅': dmg(0.35, 1.0, 'B', 4, '鬼人化中 与ダメUP。鬼人強化中に乗るかは不明（要検証）', (GW, GR), '鬼人化中35%（要検証）'),
        '洞察': crit(1.0, 'B', 3, '会心率UP', (AL, 'game8.co'), '会心率1%＝期待ダメージ+0.25%'),
        '徹底追撃': dmg(0.4, 1.0, 'B', 3, 'のけぞり・制圧後 与ダメUP', (AL,), '発動率40%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (AL,), '怒り中50%'),
        '無垢': dmg(0.4, 1.0, 'B', 3, '体力満タン時 与ダメUP', (), '満タン維持40%'),
    }},
}

models['raya'] = {
    'name': 'ラヤ', 'weapon': '双剣', 'element': '火', 'type': '巧作', 'rarity': 'SR',
    'note': '罠で拘束する火属性双剣。固有の連撃とも相性がいい。',
    'sources': [{'title': 'Game8 ラヤ', 'url': 'https://game8.jp/mhoutlanders/784193'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '連撃強化': dmg(0.9, 1.0, 'S', 7, '双剣は常時発動', (GW,), '発動率90%'),
        '火属性ダメージUP': elem(sources=(G8, GW)),
        '鬼人の修羅': dmg(0.5, 1.0, 'A', 4, '鬼人化中 与ダメUP（ゲージ消費で解除）', (GW, G8, GR), '鬼人化中50%'),
        '回避強化': dmg(0.5, 1.0, 'A', 4, 'ジャスト回避後 与ダメUP', (GR,), '発動率50%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (G8,), '破壊済み部位50%'),
        '洞察': crit(1.0, 'B', 3, '会心率UP', (), '会心率1%＝期待ダメージ+0.25%'),
        '本気': tiny('攻撃が弾かれなくなる', (G8,)),
    }},
}

models['madre'] = {
    'name': 'マドレ', 'weapon': '弓', 'element': '水', 'type': '支援', 'rarity': 'SR',
    'note': '回復支援もできる水属性弓。',
    'sources': [{'title': 'Game8 マドレ', 'url': 'https://game8.jp/mhoutlanders/784190'}],
    'model': {'elementShare': 0.4, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '弓スキル強化': dmg(1.0, 0.7, 'S', 4, '弓のスキル1〜3のダメージUP（常時）', (G8,), 'スキル攻撃70%'),
        '水属性ダメージUP': elem(sources=(G8, GW)),
        '溜め強射': dmg(0.6, 1.0, 'A', 7, '溜め段階維持中 与ダメUP', (GW,), '発動率60%'),
        '気力変換': dmg(1.0, 0.7, 'A', 7, KIRYOKU_BOW, (GW, GR, AL, 'アウかる'), 'スキル攻撃が総ダメージの70%（弓スキル強化と同じ見積もり）'),
        '無垢': dmg(0.4, 1.0, 'B', 3, '体力満タン時 与ダメUP', (G8,), '満タン維持40%'),
        '弾導強化': RANGE,
    }},
}

models['folio'] = {
    'name': 'フォリオ', 'weapon': 'ランス', 'element': '水', 'type': '極撃', 'rarity': 'SR',
    'note': '同部位への連続突きが主力の水属性ランス。',
    'sources': [{'title': 'Game8 フォリオ', 'url': 'https://game8.jp/mhoutlanders/784194'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '貫突': dmg(0.8, 1.0, 'S', 4, '同部位連続命中で30秒 与ダメUP', (G8, GW), '発動率80%'),
        '水属性ダメージUP': elem(reason='コアパッシブで水属性ダメージ1%→与ダメ+0.2%', sources=(G8, 'game8.co'), core=0.2),
        '溜め強化': dmg(0.45, 1.0, 'A', 7, 'スキル3の溜めに乗る', (GW,), '発動率45%'),
        '回避強化': dmg(0.5, 1.0, 'A', 7, 'ジャスト回避後 与ダメUP', (G8,), '発動率50%'),
        '連撃強化': dmg(0.4, 1.0, 'B', 7, '突きの連打で発動', (G8,), '発動率40%'),
        '防御反撃': dmg(0.4, 1.0, 'B', 7, 'ジャストガード後 与ダメUP', (), '発動率40%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (G8,), '怒り中50%'),
        '破壊王': tiny('部位破壊しやすくなる', (GW,)),
    }},
}

models['brix'] = {
    'name': 'ブリックス', 'weapon': '大剣', 'element': '雷', 'type': '巧作', 'rarity': 'SR',
    'note': 'ジャストガードとめまい制圧が強みの雷属性大剣。コアパッシブの被ダメ増は雷属性ダメージ連動。',
    'sources': [{'title': 'Game8 ブリックス', 'url': 'https://game8.jp/mhoutlanders/808772'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '雷属性ダメージUP': elem(reason='固有特性（熱所持中 雷+40%）とコアパッシブ（雷属性ダメージ1%→めまい中の被ダメ+0.15%）が雷依存', sources=(G8, 'game8.co', AL), core=0.06),
        '防御反撃': dmg(0.5, 1.0, 'S', 7, 'ジャストガード後30秒 与ダメUP。ジャスガは熱エネルギー獲得手段でもある', (G8,), '発動率50%'),
        '溜め強化': dmg(0.35, 1.0, 'A', 7, '溜め攻撃命中で15秒 与ダメUP。熱エネルギー所持中は溜め斬りを使わないので低め', (GW, 'game8.co', GR), '発動率35%'),
        '破砕': dmg(0.5, 1.0, 'A', 4, 'ひるみ・部位破壊で60秒 与ダメUP', (GW,), '発動率50%'),
        '剛勢': dmg(0.3, 1.0, 'B', 7, '剛猛後30秒 与ダメUP', (GW,), '発動率30%'),
        '徹底追撃': dmg(0.5, 1.0, 'B', 3, 'めまい制圧後 与ダメUP。制圧が得意', (G8,), '発動率50%'),
        '会心撃【属性】': elemcrit(),
        '破壊王': tiny('部位破壊しやすくなる', (GW,)),
    }},
}

models['ryunosuke'] = {
    'name': 'リュウノスケ', 'weapon': '太刀', 'element': '火', 'type': '支援', 'rarity': 'SR',
    'note': '味方全体の火属性を上げる支援太刀。こんがり肉を食べるスキルがあるので弁当好きと相性がいい。',
    'sources': [{'title': 'Game8 リュウノスケ', 'url': 'https://game8.jp/mhoutlanders/808773'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '火属性ダメージUP': elem(sources=(G8, GW)),
        '練気をまといし刃': dmg(0.75, 1.0, 'S', 4, '練気ゲージ段階上昇で与ダメUP', (G8, AL, GR), '発動率75%'),
        '弁当好き': dmg(0.6, 1.0, 'A', 3, 'スキル1でこんがり肉を食べられるので食後の与ダメUPを維持しやすい（GameWithのみ採用）', (GW,), '発動率60%'),
        '回避強化': dmg(0.4, 1.0, 'B', 4, 'ジャスト回避後 与ダメUP', ('game8.co',), '発動率40%'),
        '抜刀一閃': dmg(0.4, 1.0, 'B', 7, '抜刀攻撃後 与ダメUP。キャラ個別ガイドは未採用', (GR,), '発動率40%'),
        '弱点攻撃': crit(0.6, 'B', 3, '弱点部位での会心率UP', (GW,), '弱点部位60%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (GW,), '破壊済み部位50%'),
        '破砕': tiny('大剣スキル。太刀には乗らないが快適枠', (GW,)),
    }},
}

models['fiya'] = {
    'name': 'フィーヤ', 'weapon': '大剣', 'element': '火', 'type': '巧作', 'rarity': 'SSR',
    'note': '溜めて斬る火属性大剣。心火段階で攻撃力が上がり、奥義の熾魂中は心火3を維持。GameWith の最強装備は溜め強化・不屈の意志・会心撃【属性】・火属性ダメージUP。',
    'sources': [{'title': 'GameWith フィーヤ', 'url': 'https://gamewith.jp/mhoutlanders/577457'}, {'title': 'Gamerch フィーヤ', 'url': 'https://gamerch.com/mho/985728'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '火属性ダメージUP': elem(sources=(GW, GR)),
        '溜め強化': dmg(0.8, 1.0, 'S', 7, 'スキル2止めし炎で溜め段階が上がり、断龍斬り・強なぎ払いも溜め技。15秒持続を切らさず回せる。GameWith の最強装備はLv7', (GW, GR), '発動率80%'),
        '抜刀一閃': dmg(0.6, 1.0, 'A', 7, 'スキル3旋回納刀で納刀→抜刀を繰り返す。Gamerch のおすすめ防具はLv5（GameWith は不採用）', (GR,), '発動率60%'),
        '回避強化': dmg(0.5, 1.0, 'A', 4, 'スキル3旋回納刀で攻撃をかわすと心火段階も上がる', (GR,), '発動率50%'),
        '防御反撃': dmg(0.4, 1.0, 'B', 7, 'スキル1のガード・流しの構えから断龍斬り', (GR,), '発動率40%'),
        '破砕': dmg(0.4, 1.0, 'B', 4, 'ひるみ・部位破壊で与ダメUP', (GR,), '発動率40%'),
        '滞空': dmg(1.0, 0.1, 'B', 7, 'Gamerch の一覧にあるが大剣で滞空攻撃は少ない', (GR,), '滞空攻撃が総ダメージの10%'),
        '弱点攻撃': crit(0.65, 'B', 3, '弱点部位での会心率UP', (GR,), '弱点部位65%'),
        '洞察': crit(1.0, 'B', 3, '会心率UP', (GR,), '会心率1%＝期待ダメージ+0.25%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (GR,), '怒り中50%'),
        '会心撃【属性】': elemcrit(sources=(GW, GR)),
        '無垢': dmg(0.4, 1.0, 'B', 3, '体力満タン時 与ダメUP', (GR,), '満タン維持40%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (GR,), '破壊済み部位50%'),
        'ポテンシャル解放': crit(0.65, 'B', 3, '開始90秒後から会心率UP', (GR,), '狩猟時間の65%'),
    }},
}

models['stiria'] = {
    'name': 'スティリア', 'weapon': '弓', 'element': '氷', 'type': '支援', 'rarity': 'SSR',
    'note': '演奏テンポを上げてスキルで戦う氷属性弓。スキル2・3は跳んで空中から射つ。奥義で味方全員の全属性ダメージUP。',
    'sources': [{'title': 'MHO Hub スティリア', 'url': 'https://mhohub.com/ja/adventurers/stylia/'}, {'title': 'Gamerch スティリア', 'url': 'https://gamerch.com/mho/1034856'}],
    'model': {'elementShare': 0.4, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.25, 'skills': {
        '氷属性ダメージUP': elem(sources=(GR,)),
        '弓スキル強化': dmg(1.0, 0.7, 'S', 4, 'スキル1〜3（ワルツ・スワンステップ・ルッツ）が主な攻撃', (GR,), 'スキル攻撃が総ダメージの70%'),
        '回避強化': dmg(0.6, 1.0, 'A', 4, 'スキル1ワルツは移動中に攻撃を回避すると強化される', (GR,), '発動率60%'),
        '滞空': dmg(1.0, 0.4, 'A', 7, 'スキル2は跳躍して射つ、スキル3は空中で連続射撃', (GR,), '滞空攻撃が総ダメージの40%'),
        '溜め強射': dmg(0.5, 1.0, 'A', 7, 'スキル3の突進命中で溜め段階が上がる', (GR,), '発動率50%'),
        '弾導強化': RANGE,
        '弱点攻撃': crit(0.6, 'B', 3, '弱点部位での会心率UP', (GR,), '弱点部位60%'),
        '洞察': crit(1.0, 'B', 3, '会心率UP', (GR,), '会心率1%＝期待ダメージ+0.25%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (GR,), '怒り中50%'),
        '会心撃【属性】': elemcrit(sources=(GR,)),
        '無垢': dmg(0.4, 1.0, 'B', 3, '体力満タン時 与ダメUP', (GR,), '満タン維持40%'),
        'ポテンシャル解放': crit(0.65, 'B', 3, '開始90秒後から会心率UP', (GR,), '狩猟時間の65%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (GR,), '破壊済み部位50%'),
    }},
}

models['yumia'] = {
    'name': 'ユーミア', 'weapon': 'チャージアックス', 'element': '龍', 'type': '極撃', 'rarity': 'SSR',
    'note': '剣モードでためたビンを、奥義の変身（斧モード30秒）で一気に使う龍属性チャアク。コアパッシブで龍属性ダメージ1%→与ダメ+0.2%（上限22.5%）。Game8 は龍属性ダメージUP Lv7＋不屈の意志＋融光活性を推奨。',
    'sources': [{'title': 'Game8 ユーミア', 'url': 'https://game8.jp/mhoutlanders/861243'}, {'title': 'Gamerch ユーミア', 'url': 'https://gamerch.com/mho/1047556'}, {'title': 'GameWith ユーミア', 'url': 'https://gamewith.jp/mhoutlanders/596228'}],
    'model': {'elementShare': 0.35, 'weaponElement': 600, 'critPerPct': CRIT_BASE, 'critRate': 0.3, 'skills': {
        '龍属性ダメージUP': elem(reason='コアパッシブで龍属性ダメージ1%→与ダメ+0.2%（上限22.5%）なので最優先', sources=(G8, GW, GR), core=0.2),
        '変形強化': dmg(0.85, 1.0, 'S', 4, '武器変形で60秒 与ダメUP＋属性攻撃力+25。奥義で斧モードに変身し、スキル2・3でも剣と盾を合体させる', (GR,), '発動率85%'),
        '連撃強化': dmg(0.5, 1.0, 'A', 7, '斧モードの連続攻撃で条件を満たせる', (G8, GR), '発動率50%'),
        '防御反撃': dmg(0.4, 1.0, 'B', 7, 'ジャストガードで剣撃エネルギーがたまるので、ガードを狙う立ち回り', (GW,), '発動率40%'),
        '回避強化': dmg(0.35, 1.0, 'B', 4, 'ジャスト回避でビンが1本たまる', (GR,), '発動率35%'),
        '弱点攻撃': crit(0.65, 'B', 3, '弱点部位での会心率UP', (), '弱点部位65%'),
        '洞察': crit(1.0, 'B', 3, '会心率UP', (G8,), '会心率1%＝期待ダメージ+0.25%'),
        '闘志': crit(0.5, 'B', 3, '怒り時の会心率UP', (), '怒り中50%'),
        '会心撃【属性】': elemcrit(),
        '無垢': dmg(0.4, 1.0, 'B', 3, '体力満タン時 与ダメUP', (), '満タン維持40%'),
        '弱点追撃': proc(0.5, 0.75, 'B', 3, '破壊済み部位への追加ダメージ', (), '破壊済み部位50%'),
        'ポテンシャル解放': crit(0.65, 'B', 3, '開始90秒後から会心率UP', (), '狩猟時間の65%'),
        'ガードテクニック': tiny('ガードのけぞり軽減', (G8,)),
    }},
}

# 融光種ディアネロ（レア14・冒険ランク56〜）のスキル。どのキャラ・武器でも全部の攻撃に乗る与ダメUP（数値はアウかるのスキルデータ）。
# 背水の陣は「体力61以下」のとき。融光怪力Lv3は体力上限-60%なので、料理で体力が150になっていても上限は60になり、常に発動する
# （link: 融光怪力がLv3以上なら発動率を1.0にする。app.js の damageSpec と solver.js の evaluate で扱う）。
# 体力強化（体力+10〜30）が1つでも付くと上限が61を超えるので、そのときは連動しない（link の block。ユーザーがゲームで確認、2026-12-03）。
# それ以外のときは、被弾して回復するまでの「体力61以下でいる時間」を15%とみる。
HAISUI_UPTIME = 0.15
COMMON_SKILLS = {
    '融光怪力': dmg(1.0, 1.0, 'A', 3, '体力の上限が下がる代わりに全部の攻撃の与ダメUP（Lv1 +3%・Lv2 +6%・Lv3 +9%）。Lv3は体力上限-60%',
                    ('アウかる', 'ゲーム画面'), '常に発動'),
    '背水の陣': {**dmg(HAISUI_UPTIME, 1.0, 'A', 1, '体力61以下で与ダメ+23%（融光種ディアネロ2部位のセット効果）。融光怪力Lv3と組むと体力の上限が60以下になるので常に発動。体力強化が付くと61を超えるので発動しない',
                      ('アウかる', 'ゲーム画面'), '融光怪力Lv3のときは常に発動。それ以外は体力61以下の時間15%'),
                 'link': {'skill': '融光怪力', 'lv': 3, 'uptime': 1.0, 'block': '体力強化'}},
    # 融光感知は「融光種モンスターが狂暴状態のとき」。数値は融光種相手のときだけ（skills の pct は0、pctYuko に数値。tools/observed/skills_20261124_yuko_kanchi.json）。
    # 狂暴状態は時間がたっても解けず融光部位を壊すまで続くが、壊すとしばらく解けるので、融光種相手は半分の時間とみる
    '融光感知': dmg(0.5, 1.0, 'A', 5, '融光種が狂暴状態のとき全部の攻撃の与ダメUP（Lv1 +4%・Lv3 +13%・Lv5 +25%）。通常種が相手のときは効かない',
                    (GW, 'アウかる'), '融光種相手で狂暴状態の時間を半分とみる'),
    # 不屈の意志は「状態異常か融光活性状態になったとき、一定時間」。プレイヤーの間で「勝手に発動する」と言われているので（ユーザーの話、2026-11-24）、ずっと発動とみる。
    # 融光活性（融光種リオハート2部位のセット）の+10%は、いつ「融光の影響」を受けるのか分からないので入れていない
    '不屈の意志': dmg(1.0, 1.0, 'A', 3, '全部の攻撃の与ダメUP（Lv1 +3%・Lv2 +6%・Lv3 +12%）。状態異常か融光活性のときの効果だが、勝手に発動すると言われている。Lv3は融光種リオハートの胴（Lv2）と頭か腕（Lv1）の2部位',
                      ('アウかる', 'ゲーム画面'), 'ずっと発動とみる（プレイヤーの話）'),
    # 融光活性（融光種リオハート2部位のセット）は通常種・融光種どちらでも常に発動すると言われている（ユーザーの話、2026-11-24）。
    # +10%（30秒）と-10%（30秒）が交互なら差し引きゼロとして0。不屈の意志Lv3で-10%が消えるので、そのときは+10%がずっと乗る
    '融光活性': {**dmg(0.0, 1.0, 'A', 1, '与ダメ+10%（30秒）のあと-10%（30秒）。常に発動すると言われている。不屈の意志Lv3で-10%の方が消えるので、そのときは+10%がずっと乗る（融光種リオハート2部位のセット効果）',
                      ('ゲーム画面', 'アウかる'), '不屈の意志Lv3のときはずっと+10%、それ以外は差し引きゼロ'),
                 'link': {'skill': '不屈の意志', 'lv': 3, 'uptime': 1.0}},
}

# ---------------- シーズン1（2026-12-25〜）：レア15の防具に1つずつ付くスキル ----------------
# 数値はアウかる・GameWith。発動している割合は、条件と、いまのモデルの近いスキルの値から見積もる（アウかるは0%から自分で入れる作り）。
#   連携技・共闘技が条件のもの：連携技は40秒に1回（Gamerch）、バフは45〜60秒なので、だいたい続く（80%）
#   「協力」を使うもの：連携技・共闘技のたびに1つもらえる（Game8）。使う動きが要るので、その動きのスキル（回避強化など）を積むキャラだけ60%
RENKEI = 0.8; KYORYOKU = 0.6; BROKEN = 0.5
AU = 'アウかる'
# 溜め攻撃・抜刀攻撃そのものが総ダメージに占める割合（溜め強化・抜刀一閃は「当てたあと全部に乗る」スキルなので、その発動率は使えない）
CHARGE_SHARE = {'fiya': 0.7, 'ensho': 0.8, 'hero_gs': 0.8, 'hero_hammer': 0.7, 'lord': 0.7, 'brix': 0.35, 'folio': 0.35, 'hero_lance': 0.35}
DRAW_SHARE = {'fiya': 0.25, 'midori': 0.25, 'hero_ls': 0.3, 'ryunosuke': 0.2}
NAGARE = {
    '火': ('炎の奔流', 0.8, '弱点に当てると10秒、火属性ダメージUP（パーティ全員）', '弱点に当て続けて80%'),
    '水': ('潮の奔流', RENKEI, '「協力」をもらうか使うと60秒、水属性ダメージUP（パーティ全員）', '発動率80%'),
    '氷': ('冷気の奔流', 0.7, '連携技・共闘技が当たると60秒、氷属性ダメージUP（3段まで・パーティ全員）', '3段に対して70%'),
    '雷': ('雷の奔流', 0.85, '弱点に当てるたびに20秒、雷属性ダメージUP（3段まで・パーティ全員）', '3段に対して85%'),
    '龍': ('滅びの奔流', 0.85, 'モンスターが怒り・疲労・咆哮になると60秒、龍属性ダメージUP（パーティ全員）', '発動率85%'),
}
def season1(cid, m):
    sk = m['model']['skills']; wt = m['weapon']; out = {}
    up = lambda n, d=0.0: sk[n].get('uptime', d) if n in sk else d
    share = lambda n: sk[n].get('share', 1.0)
    weak = up('弱点攻撃', 0.6)
    core = next((v.get('core', 0.0) for k, v in sk.items() if k.endswith('属性ダメージUP')), 0.0)
    for el, (name, u, why, asm) in NAGARE.items():
        if m.get('element') in (None, el):
            out[name] = {**elem('A', 6, 'レア15で付く。' + why, (AU, GW), asm, core), 'uptime': u, 'elem': el}
    add = lambda name, u, sh, why, asm: out.__setitem__(name, dmg(round(u, 3), sh, 'A', 6, 'レア15で付く。' + why, (AU, GW), asm))
    if cid in CHARGE_SHARE: add('好機・溜め痛撃', weak, CHARGE_SHARE[cid], '溜め攻撃を弱点に当てたとき与ダメUP', f'溜め攻撃が総ダメージの{round(CHARGE_SHARE[cid]*100)}%・弱点{round(weak*100)}%')
    if cid in DRAW_SHARE: add('好機・抜刀一閃', RENKEI, DRAW_SHARE[cid], '連携技・共闘技のあと45秒、抜刀した攻撃の与ダメUP', f'抜刀攻撃が総ダメージの{round(DRAW_SHARE[cid]*100)}%')
    if '気力変換' in sk: add('好機・気力', RENKEI, share('気力変換'), '連携技・共闘技のあと45秒、スタミナを使う攻撃の与ダメUP', '発動率80%・乗る攻撃は気力変換と同じ')
    if '一撃貫通' in sk: add('流転・貫通撃', 0.7, share('一撃貫通'), '部位を壊すたびに90秒、貫通攻撃の与ダメUP', '発動率70%・乗る攻撃は一撃貫通と同じ')
    if wt in ('弓', 'ヘビィボウガン'): add('協力射撃', RENKEI, 1.0, '連携技・共闘技のあと45秒、遠距離攻撃の与ダメUP', '発動率80%')
    if '剛勢' in sk: add('協力強打', KYORYOKU * min(1.0, up('剛勢') / 0.5), 1.0, '剛猛のあと「協力」を使って90秒、与ダメUP（2段まで）', '2段に対しての割合')
    if '回避強化' in sk: add('協力カウンター', KYORYOKU * min(1.0, up('回避強化') / 0.5), 1.0, 'ジャスト回避のあと「協力」を使って90秒、与ダメUP（2段まで）', '2段に対しての割合')
    if '防御反撃' in sk: add('協力守勢', KYORYOKU * min(1.0, up('防御反撃') / 0.5), 1.0, 'ジャストガードのあと「協力」を使って90秒、与ダメUP（2段まで）', '2段に対しての割合')
    if 'チャージ準備' in sk: add('協力チャージ', up('チャージ準備'), 1.0, 'スタミナ満タンを10秒保つと「協力」を使って50秒、与ダメUP', '発動率はチャージ準備と同じ')
    if '滞空' in sk: add('空中特攻', weak * up('滞空', 1.0), share('滞空'), '滞空スキルを弱点に当てたとき与ダメUP＋氷属性攻撃力', f'滞空攻撃の割合は滞空と同じ・弱点{round(weak*100)}%')
    if wt in ('ヘビィボウガン', 'チャージアックス'): add('集中・装填', 0.9 * BROKEN, 1.0, 'リロード・ビンのチャージのあと30秒、壊した部位への与ダメUP＋龍属性攻撃力', '発動率90%・壊した部位50%')
    if '弁当好き' in sk: add('集中・満腹術', up('弁当好き') * BROKEN, 1.0, 'こんがり肉を食べて45秒、壊した部位への与ダメUP', '発動率は弁当好きと同じ・壊した部位50%')
    add('集中・精神統一', 0.9 * BROKEN, 1.0, '壊した部位に当て続けると、その部位への与ダメUP（4段まで）', '4段を90%・壊した部位50%')
    return out

HERO_ELEMENT_NOTE = ' 属性は、Game8・アルテマが火（レウス／ジャナフ／リオハート防具と絵装リオレイアが揃う）を先頭に推奨、GameWithは「5属性のうち一番数値の高い武器」。爆破・毒・麻痺武器だと属性特化と会心コアパッシブが発動しないので不利。'
ELEM_UP_SHARE = 1.2
for cid, m in models.items():
    if cid.startswith('hero_'):
        m['note'] = m['note'] + HERO_ELEMENT_NOTE
    m['model'].setdefault('elemUpShare', ELEM_UP_SHARE)
    for k, v in COMMON_SKILLS.items():
        m['model']['skills'].setdefault(k, v)
    for k, v in season1(cid, m).items():
        m['model']['skills'].setdefault(k, v)
json.dump({'characters': models}, open(OUT, 'w'), ensure_ascii=False, indent=1)
print('wrote', OUT, len(models), 'models')
