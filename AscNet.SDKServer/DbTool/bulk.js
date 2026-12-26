'use strict';
// Bulk actions (まとめて操作): every "unlock all" and "max everything" step in one list with what each would change now,
// then a preview worked out on the server by the same code that applies it, and one change that one undo takes back.
// Each screen's own menu opens the same preview (A.openBulk), so there is one way to do a bulk step everywhere.
(() => {
  const A = window.App;
  const { t, el, icon, api, row, list, section, empty, skeleton, fmt, confirm, toast, fail, busy } = A;

  const STRINGS = {
    ja: {
      bk: {
        title: 'まとめて操作', hubMeta: '全キャラ追加・最大育成・見た目の全開放など',
        intro: '押すと、先に変わる内容と件数を確認できます。適用は 1 回の「元に戻す」で全部戻せます。',
        groups: { build: '育成をまとめて', characters: 'キャラ', equipment: '装備', cubs: 'CUB', items: 'アイテム', looks: '見た目', progress: '進み具合' },
        act: {
          'build.all': ['全部まとめて最大まで育てる', '持っているキャラ・装備・CUB を最大に。スキルは上限まで'],
          'characters.add': ['全キャラを追加', 'まだいないキャラを全員追加'],
          'characters.max': ['所持キャラを全員最大に', 'レベル・ランク・階級・スキル（上限まで）'],
          'equipment.add': ['全装備を追加', 'まだない武器・意識を 1 つずつ'],
          'equipment.max': ['所持装備を全部最大に', '突破・レベル・共鳴・超越'],
          'cubs.add': ['全 CUB を追加', 'まだいない CUB を 1 体ずつ'],
          'cubs.max': ['所持 CUB を全部最大に', 'レベル・突破・品質・スキル'],
          'items.fill': ['全アイテムを上限まで', '上限より多いものはそのまま'],
          'looks.all': ['見た目を全部開放', 'コーデ・アイコン・メダル・プレート・称号・チャット枠・スタンプ・武器コーデ'],
          'looks.coating': ['武器コーデを全部開放', '期限つきは無期限に'],
          'stages.all': ['全ステージを星 3 クリアに', 'メイン・サイドの通常ステージ。今の記録は消しません'],
          'awareness.clear': ['国境協定の全章をクリア済みに', 'まだクリアしていない章だけ'],
        },
        lookAct: k => [`${t('kinds.' + k)}を全部開放`, '持っていないものだけ'],
        line: {
          'character.added': '追加するキャラ', 'character.maxed': '最大にするキャラ', 'equip.added': '追加する装備', 'equip.maxed': '最大にする装備',
          'skill.capped': 'スキルを上限に合わせるキャラ', 'cub.added': '追加する CUB', 'cub.maxed': '最大にする CUB',
          'item.filled': '上限まで増やすアイテム', 'coating.unlocked': '開放する武器コーデ', 'look.coating': '武器コーデ',
          'stage.added': '新しくクリアにするステージ', 'stage.raised': '星 3 クリアに上げるステージ', 'stage.hidden': '開く隠しステージ',
          'chapter.cleared': 'クリア済みにする章',
        },
        lineLook: k => t('kinds.' + k),
        more: n => `ほか ${n} 件`, count: n => `${n} 件`, done0: '済み', blocked: 'できない',
        blockedWhy: { 'no-game-data': 'ゲームのデータがまだありません', 'not-allowed': 'ゲームの規則でできません' },
        note: {
          'cub.incomplete': n => `表がそろっていない CUB ${n} 体はそのままにします。`,
          unsupported: (k, n) => `${t('kinds.' + k)}のうち、サーバーが付与できない ${n} 件は除きます。`,
        },
        capNote: 'スキルは加算を含めた上限（Lv 35 か表の最後）までです。装備の共鳴で超える分は基本レベルを下げて合わせます。',
        againNote: 'もう一度実行しても重複はしません（足りない分だけ足します）。',
        changes: '変更', nothing: '変更はありません', allDone: 'すべて済んでいます', allDoneText: 'この操作で変わるものはありません。',
        applyBtn: n => `${n} 件を適用`, confirmTitle: name => `${name}`, confirmBody: n => `${n} 件変えます。1 回の「元に戻す」で全部戻せます。`,
        ok: '適用する', done: (name, n) => `${name}：${n} 件変えました`, loading: '変わる内容を確認しています',
      },
    },
    en: {
      bk: {
        title: 'Bulk actions', hubMeta: 'Add every character, max everything, unlock all looks…',
        intro: 'Each one shows what changes and how many before anything is saved. One undo takes an applied action back.',
        groups: { build: 'Build everything', characters: 'Characters', equipment: 'Equipment', cubs: 'CUBs', items: 'Items', looks: 'Looks', progress: 'Progress' },
        act: {
          'build.all': ['Max out everything owned', 'Characters, equipment and CUBs to the top; skills to their limit'],
          'characters.add': ['Add every character', 'Everyone not owned yet'],
          'characters.max': ['Max every owned character', 'Level, rank, grade, skills (to the limit)'],
          'equipment.add': ['Add every piece of equipment', 'One of each weapon and memory not owned'],
          'equipment.max': ['Max every owned piece', 'Breakthrough, level, resonance, overrun'],
          'cubs.add': ['Add every CUB', 'One of each CUB not owned'],
          'cubs.max': ['Max every owned CUB', 'Level, overclock, quality, skills'],
          'items.fill': ['Fill every item to its limit', 'Anything above the limit stays'],
          'looks.all': ['Unlock every look', 'Outfits, portraits, medals, nameplates, titles, chat boards, emojis, weapon outfits'],
          'looks.coating': ['Unlock every weapon outfit', 'Timed ones become permanent'],
          'stages.all': ['Three-star every stage', 'Main and side stages; existing records stay'],
          'awareness.clear': ['Mark every Border Pact chapter cleared', 'Only chapters not cleared yet'],
        },
        lookAct: k => [`Unlock all ${t('kinds.' + k).toLowerCase()}`, 'Only what is not owned yet'],
        line: {
          'character.added': 'Characters added', 'character.maxed': 'Characters maxed', 'equip.added': 'Equipment added', 'equip.maxed': 'Equipment maxed',
          'skill.capped': 'Skills fitted to the limit', 'cub.added': 'CUBs added', 'cub.maxed': 'CUBs maxed',
          'item.filled': 'Items filled to the limit', 'coating.unlocked': 'Weapon outfits unlocked', 'look.coating': 'Weapon outfits',
          'stage.added': 'Stages newly cleared', 'stage.raised': 'Stages raised to three stars', 'stage.hidden': 'Hidden stages opened',
          'chapter.cleared': 'Chapters marked cleared',
        },
        lineLook: k => t('kinds.' + k),
        more: n => `and ${n} more`, count: n => `${n}`, done0: 'Done', blocked: 'Not possible',
        blockedWhy: { 'no-game-data': 'No game data yet', 'not-allowed': "The game's rules refuse it" },
        note: {
          'cub.incomplete': n => `${n} CUBs with incomplete tables stay as they are.`,
          unsupported: (k, n) => `${n} ${t('kinds.' + k).toLowerCase()} the server cannot award are left out.`,
        },
        capNote: 'Skills go to their limit with bonuses counted (Lv 35 or the end of the table); what resonance adds past it comes off the base level.',
        againNote: 'Running it again adds nothing twice (only what is missing).',
        changes: 'Changes', nothing: 'Nothing to change', allDone: 'All done', allDoneText: 'This action has nothing left to change.',
        applyBtn: n => `Apply ${n} changes`, confirmTitle: name => `${name}?`, confirmBody: n => `${n} changes. One undo takes all of them back.`,
        ok: 'Apply', done: (name, n) => `${name}: ${n} changes`, loading: 'Working out what changes',
      },
    },
  
    'zh-CN': {
      bk: {
        title: '批量操作', hubMeta: '全构造体补齐、全拉满、外观全解锁…',
        intro: '每一项都会先显示将改动的内容和数量，确认后才保存。一次「撤回」可以全部回退。',
        groups: { build: '一键养成', characters: '构造体', equipment: '装备', cubs: '辅助机', items: '道具', looks: '外观', progress: '进度' },
        act: {
          'build.all': ['把持有一切拉满', '构造体、装备、辅助机全部到顶，技能到上限'],
          'characters.add': ['补齐全部构造体', '所有尚未持有的构造体'],
          'characters.max': ['持有的构造体全部拉满', '等级、品阶、军阶、技能（到上限）'],
          'equipment.add': ['补齐全部装备', '尚未持有的武器与意识各一件'],
          'equipment.max': ['持有的装备全部拉满', '突破、等级、共鸣、超频'],
          'cubs.add': ['补齐全部辅助机', '尚未持有的辅助机各一台'],
          'cubs.max': ['持有的辅助机全部拉满', '等级、超频、品质、技能'],
          'items.fill': ['全部道具补到上限', '超过上限的保持原样'],
          'looks.all': ['解锁全部外观', '涂装、头像、勋章、铭牌、称号、聊天框、表情、武器涂装'],
          'looks.coating': ['解锁全部武器涂装', '限期项会变成永久'],
          'stages.all': ['全部关卡三星通关', '主线与支线普通关卡；已有记录保留'],
          'awareness.clear': ['边境协议全部章节标记为已通关', '只改还没通关的章节'],
        },
        lookAct: k => [`解锁全部${t('kinds.' + k)}`, '只改还没拥有的'],
        line: {
          'character.added': '将新增的构造体', 'character.maxed': '将拉满的构造体', 'equip.added': '将新增的装备', 'equip.maxed': '将拉满的装备',
          'skill.capped': '技能将贴合上限的构造体', 'cub.added': '将新增的辅助机', 'cub.maxed': '将拉满的辅助机',
          'item.filled': '将补到上限的道具', 'coating.unlocked': '将解锁的武器涂装', 'look.coating': '武器涂装',
          'stage.added': '将新通关的关卡', 'stage.raised': '将提升到三星的关卡', 'stage.hidden': '将开启的隐藏关卡',
          'chapter.cleared': '将标记为已通关的章节',
        },
        lineLook: k => t('kinds.' + k),
        more: n => `还有 ${n} 项`, count: n => `${n} 项`, done0: '已完成', blocked: '无法进行',
        blockedWhy: { 'no-game-data': '还没有游戏数据', 'not-allowed': '游戏规则不允许' },
        note: {
          'cub.incomplete': n => `表数据不完整的 ${n} 台辅助机保持不变。`,
          unsupported: (k, n) => `${t('kinds.' + k)}中有 ${n} 项服务端无法发放，已排除。`,
        },
        capNote: '技能按含加成的上限计算（Lv 35 或表格末尾）；共鸣超出的部分会从基础等级里扣回来。',
        againNote: '重复执行不会重复叠加（只补差额）。',
        changes: '改动', nothing: '没有需要改动的内容', allDone: '全部已完成', allDoneText: '这个操作已经无可改动。',
        applyBtn: n => `应用 ${n} 项改动`, confirmTitle: name => `${name}？`, confirmBody: n => `将改动 ${n} 项，一次「撤回」即可全部回退。`,
        ok: '应用', done: (name, n) => `${name}：已改动 ${n} 项`, loading: '正在计算改动内容',
      },
    },
  };
  const own = STRINGS[A.T.lang] || STRINGS.en;
  A.T.bk = own.bk;
  const b = (key, ...args) => t('bk.' + key, ...args);

  const GROUPS = ['build', 'characters', 'equipment', 'cubs', 'items', 'looks', 'progress'];
  const LEAD = { build: 'bolt', characters: 'person', equipment: 'sword', cubs: 'cub', items: 'box', looks: 'sparkle', progress: 'flag' };
  const SKILL_ACTIONS = new Set(['build.all', 'characters.max', 'equipment.max']);
  const label = key => key.startsWith('looks.') && !own.bk.act[key] ? own.bk.lookAct(key.slice(6)) : own.bk.act[key] || [key, ''];
  const lineLabel = kind => kind.startsWith('look.') && !own.bk.line[kind] ? own.bk.lineLook(kind.slice(5)) : own.bk.line[kind] || kind;
  const noteText = n => n.kind.startsWith('look.unsupported.') ? own.bk.note.unsupported(n.kind.slice(17), fmt(n.count))
    : own.bk.note[n.kind] ? own.bk.note[n.kind](fmt(n.count)) : null;

  /** The action's name in the page language, for history notes. */
  A.bulkLabel = key => label(key)[0];

  // Where each action's screen goes back to: the screen it was opened from, or the bulk list.
  const backs = new Map();
  /** Opens one bulk action's preview; `back` is the path to return to (defaults to the bulk list). */
  A.openBulk = (uid, action, back) => { backs.set(`${uid}:${action}`, back || null); A.go(`/p/${uid}/bulk/${action}`); };

  const status = a => a.blocked ? el('span', { class: 'tag warn' }, b('blocked'))
    : a.changes > 0 ? el('span', { class: 'tag brand' }, b('count', fmt(a.changes))) : el('span', { class: 'tag good' }, icon('check'), b('done0'));

  // ---- the list ----
  A.route('/p/:uid/bulk', async ({ uid }, seq) => {
    A.screen(seq, { title: b('title'), back: `/p/${uid}`, body: skeleton(10) });
    const [p, data] = await Promise.all([A.player(uid), api('GET', '/bulk?' + new URLSearchParams({ uid }))]);
    const actions = data.actions;
    A.screen(seq, {
      title: b('title'), subtitle: p.profile.name, back: `/p/${uid}`,
      body: [
        el('p', { class: 'note' }, b('intro')),
        GROUPS.map(group => {
          const rows = actions.filter(a => a.group === group).map(a => {
            const [title, meta] = label(a.action);
            return row({
              lead: LEAD[group], title, cls: a.blocked ? 'dim' : '',
              meta: a.blocked ? (own.bk.blockedWhy[a.blocked] || a.blocked) : meta,
              end: status(a), chevron: true, onclick: () => A.openBulk(uid, a.action, `/p/${uid}/bulk`),
            });
          });
          return rows.length ? section(t('bk.groups.' + group), list(rows)) : null;
        }),
      ],
    });
  });

  // ---- one action: what changes, then apply ----
  async function applyNow(uid, action, report, button) {
    const [title] = label(action);
    if (!await confirm({ title: b('confirmTitle', title), body: b('confirmBody', fmt(report.changes)), ok: b('ok') })) return;
    await busy(button, async () => {
      try {
        const data = await api('POST', '/bulk', { uid: Number(uid), action });
        A.forgetPlayer(uid);
        toast(b('done', title, fmt(data.result.changed)));
        A.render();
      } catch (e) { fail(e); }
    });
  }

  const lineRow = (line, group) => row({
    lead: LEAD[group] || 'check', title: lineLabel(line.kind),
    meta: line.samples.length ? line.samples.join(t('listSep')) + (line.count > line.samples.length ? t('listSep') + b('more', fmt(line.count - line.samples.length)) : '') : null,
    end: el('span', { class: 'value' }, fmt(line.count)),
  });

  A.route('/p/:uid/bulk/:action', async ({ uid, action }, seq) => {
    const back = backs.get(`${uid}:${action}`) || `/p/${uid}/bulk`;
    const [title, meta] = label(action);
    A.screen(seq, { title, back, body: [el('p', { class: 'note' }, b('loading')), skeleton(6)] });
    const [p, data] = await Promise.all([A.player(uid), api('GET', '/bulk/preview?' + new URLSearchParams({ uid, action }))]);
    const report = data.report;
    const group = action.split('.')[0] === 'looks' ? 'looks' : { build: 'build', characters: 'characters', equipment: 'equipment', cubs: 'cubs', items: 'items' }[action.split('.')[0]] || 'progress';
    const notes = report.notes.map(noteText).filter(Boolean);
    A.screen(seq, {
      title, subtitle: p.profile.name, back,
      body: [
        el('div', { class: 'hero' }, el('div', { class: 'facts' },
          el('span', {}, meta),
          el('span', {}, b('changes'), ' ', el('b', {}, b('count', fmt(report.changes)))))),
        report.changes > 0 ? section(null, list(report.lines.map(line => lineRow(line, group)))) : empty(b('allDone'), b('allDoneText')),
        notes.map(n => el('p', { class: 'note' }, n)),
        SKILL_ACTIONS.has(action) ? el('p', { class: 'note' }, b('capNote')) : null,
        el('p', { class: 'note' }, b('againNote')),
      ],
      bar: report.changes > 0
        ? el('button', { class: 'btn primary', type: 'button', onclick: e => applyNow(uid, action, report, e.currentTarget) }, icon('check'), b('applyBtn', fmt(report.changes)))
        : el('button', { class: 'btn', type: 'button', disabled: true }, b('nothing')),
    });
  });

  // ---- the hub entry: first row of 編集する, and the search ----
  A.hubAdd({ slot: 'edit', order: -10, rows: (uid, p) => (!p.hasInventory || !p.hasCharacters) ? null
    : [row({ lead: 'bolt', title: b('title'), meta: b('hubMeta'), chevron: true, onclick: () => A.go(`/p/${uid}/bulk`) })] });
  A.searchAdd([['bulk', b('title'), 'bolt']]);
})();
