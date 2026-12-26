'use strict';
// The rest of a player's game life, each with its own screen: missions and activeness, the dormitory, teams, friends,
// research records and the player's side of the commandant guild. Steps the game has a request for are sent as that
// request, so the game's own rules apply; every change can be undone from History.
(() => {
  const A = window.App;
  const T = A.T;
  const { el, icon, api, row, list, section, empty, skeleton, fmt, unixTime, sheet, confirm, toast, fail } = A;

  const STRINGS = {
    ja: {
      hubRest: '暮らしと記録', findOption: '名前で絞り込む', current: '選択中',
      missions: '任務', missionsMeta: '進み具合、達成、報酬の受け取り',
      dorm: '寮', dormMeta: '部屋、キャラの配置、気分と体力',
      teams: '編成', teamsMeta: 'チームのメンバーとリーダー',
      friends: 'フレンド', friendsMeta: 'フレンド、申請、ブロック',
      draws: '研究の記録', drawsMeta: '引いた結果の履歴と今日の回数',
      guild: '指揮局', guildMeta: '所属と再加入までの待ち時間',
      kinds: { daily: '日課', weekly: '週課', achievement: '実績', story: 'ストーリー', dorm: '寮', other: 'その他' },
      filters: { all: 'すべて', achieved: '受取待ち', active: '進行中', finished: '受取済み' },
      missionNote: '報酬が入るのは「受け取る」だけです。ほかの操作では報酬は入りません。',
      findMission: '任務の名前か ID', states: { 1: '進行中', 3: '受取待ち', 4: '受取済み' },
      waitingN: n => `受取待ち ${n} 件`, progress: (v, n) => `${v} / ${n}`, shownOf: (n, all) => `${all} 件中 ${n} 件を表示`, noneHere: 'この種類の任務はありません',
      claim: '受け取る', claimAll: n => `受け取り待ちをすべて受け取る（${n}）`, achieve: '達成にする',
      achieveNote: 'ゲームと同じ数え方で進み具合を目標まで進めます。ほかの記録から決まる任務は変えられません。',
      markClaimed: '報酬なしで受け取り済みにする', unclaim: 'もう一度受け取れるようにする',
      claimAllTitle: kind => `${kind}の受け取り待ちをすべて受け取りますか？`, claimAllBody: '報酬はゲームで受け取ったときと同じように入ります。',
      claimed: '受け取りました。', claimedN: n => `${n} 件受け取りました。`, achieved: '達成にしました。', marked: '受け取り済みにしました。', unclaimed: 'もう一度受け取れます。',
      activeness: '活躍度', activenessDaily: '今日の活躍度', activenessWeekly: '今週の活躍度',
      milestones: (got, all) => `報酬 ${got} / ${all} 受け取り済み`, setActiveness: '活躍度を変える', claimActiveness: '届いた報酬を受け取る',
      resetActiveness: '活躍度の報酬をもう一度受け取れるようにする', periodReset: '新しい日・週になったため、ゲームと同じように任務を更新しました。',
      needOffline: 'ゲームを閉じると表示できます', needOfflineText: '任務はゲームと同じ計算で表示するため、ゲームを閉じている間だけ開けます。',
      rooms: '部屋', characters: 'キャラ', openMore: '部屋を開放する', lockedN: n => `未開放 ${n} 部屋`, fullBoth: '気分と体力を 100 に', closed: '未開放', open: '開放済み', freeRoom: '最初から使える',
      roomMeta: (c, cap, f) => `キャラ ${c} / ${cap} · 家具 ${f}`, openRoom: 'この部屋を開放する', openRoomBody: '開放に必要なアイテムは使いません。最初から置かれている家具も付きます。',
      openRoomOk: '開放する', rename: '名前を変える', roomName: '部屋の名前', nameLimit: n => `${n} 文字まで`,
      notInDorm: '寮にいない', inRoom: name => name, moodVitality: (m, v) => `気分 ${m} · 体力 ${v}`, working: '仕事中',
      mood: '気分', vitality: '体力', room: 'いる部屋', none: 'なし', fillAll: '全員の気分と体力を 100 にする',
      fillAllTitle: '全員の気分と体力を 100 にしますか？', fillAllOk: '100 にする', dormSaved: '変更しました。', roomOpened: '部屋を開放しました。',
      furnitureNote: (all, stored) => `家具 ${all} 個（しまってある ${stored} 個）。家具を増やす・減らすのは「見た目・コレクション」の家具からできます。`,
      team: n => `チーム ${n}`, prefab: '保存した編成', position: n => `${n} 番`, leader: 'リーダー', firstFight: '最初に出るキャラ', empty: '空き',
      teamName: 'チームの名前', teamNote: '持っているキャラから選びます。同じキャラは 1 か所だけです。', teamSaved: '編成を変えました。',
      deletePrefab: 'この保存した編成を消す', deletePrefabBody: 'ゲームの「保存した編成」から消えます。変更履歴から元に戻せます。', prefabDeleted: '消しました。',
      noTeams: 'まだ編成がありません', noTeamsText: 'ゲームで一度編成するとここに並びます。',
      friendList: 'フレンド', applications: '届いている申請', blocked: 'ブロック中', noFriends: 'フレンドはいません',
      friendMeta: (uid, lv) => `UID ${uid}` + (lv ? ` · レベル ${lv}` : ''), missingPlayer: '（いないプレイヤー）', since: t => `${t} から`,
      remark: '備考', remarkNote: n => `${n} 文字まで。空にすると消えます。`, saveRemark: '備考を保存', removeFriend: 'フレンドから外す',
      removeFriendBody: '相手のフレンドからも外れます。変更履歴から元に戻せます。', removed: 'フレンドから外しました。',
      accept: '承認する', refuse: '断る', accepted: 'フレンドになりました。', refused: '断りました。', unblock: 'ブロックをやめる', unblocked: 'ブロックをやめました。',
      sendRequest: 'フレンド申請を送る', targetUid: '相手の UID', sent: '申請を送りました。', send: '送る',
      drawGroups: '研究ごとの記録', drawCounts: '研究ごとの回数', records: n => `${n} 件`, todayTotal: (d, a) => `今日 ${d} 回 · 合計 ${a} 回`,
      clearHistory: 'この研究の履歴を消す', clearHistoryBody: 'ゲームの「研究の記録」から消えます。天井の回数はそのままです。', historyCleared: '履歴を消しました。',
      resetToday: '今日の回数を 0 にする', todayReset: '今日の回数を 0 にしました。', noDraws: 'まだ研究を引いていません',
      freeTickets: n => `無料の研究チケット ${n} 枚`, latest: '最近の結果',
      noGuild: '指揮局に入っていません', guildMetaLine: (lv, n) => `レベル ${lv} · メンバー ${n} 人`, rank: '役職', joined: '加入',
      leaderTag: '局長', cooldown: '再加入までの待ち時間', cooldownUntil: t => `${t} まで`, noCooldown: 'すぐ入れます',
      clearCooldown: '待ち時間をなくす', cooldownCleared: 'すぐに入れるようになりました。',
      guildNote: '指揮局そのもの（名前やメンバー）は、ほかのプレイヤーと共有のためここでは変えません。',
      errors: {
        'not-achieved': 'まだ達成していません。', derived: 'この任務はほかの記録（ステージやキャラなど）から進み具合が決まるため、ここでは達成にできません。',
        'bad-task': 'その任務はいま開いていません。', 'not-claimed': 'まだ受け取っていません。', 'nothing-to-claim': '受け取れるものがありません。',
        'game-refused': 'ゲームがこの操作を受け付けませんでした: ', 'bad-room': 'その部屋はありません。', 'room-full': 'その部屋はいっぱいです。',
        working: 'そのキャラは寮で仕事中です。', 'bad-team': '編成が正しくありません: ',
        self: '自分自身には送れません。', 'not-friend': 'フレンドではありません。',
        'no-application': 'その申請はもうありません。', 'friends-full': 'フレンドの上限に達しています。', 'their-friends-full': '相手のフレンドが上限です。',
        blocked: 'どちらかがブロックしています。', 'not-blocked': 'ブロックしていません。', 'too-soon': 'まだ申請できません（間隔があいていません）。',
        'their-applications-full': '相手に届いている申請が上限です。', 'daily-limit': '今日の申請の上限に達しています。', 'bad-player': 'UID が正しくありません。',
        'no-cooldown': 'すでに入れます。',
      },
    },
    en: {
      hubRest: 'Life and records', findOption: 'Filter by name', current: 'Chosen',
      missions: 'Missions', missionsMeta: 'Progress, achieving, claiming rewards',
      dorm: 'Dormitory', dormMeta: 'Rooms, who lives where, mood and vitality',
      teams: 'Teams', teamsMeta: 'Team members and leader',
      friends: 'Friends', friendsMeta: 'Friends, requests, blocks',
      draws: 'Research records', drawsMeta: 'Pull history and today\'s counts',
      guild: 'Guild', guildMeta: 'Membership and the wait to join again',
      kinds: { daily: 'Daily', weekly: 'Weekly', achievement: 'Achievements', story: 'Story', dorm: 'Dorm', other: 'Other' },
      filters: { all: 'All', achieved: 'To claim', active: 'Open', finished: 'Claimed' },
      missionNote: 'Only "Claim" gives rewards. The other steps give none.',
      findMission: 'Mission name or ID', states: { 1: 'In progress', 3: 'To claim', 4: 'Claimed' },
      waitingN: n => `${n} to claim`, progress: (v, n) => `${v} / ${n}`, shownOf: (n, all) => `Showing ${n} of ${all}`, noneHere: 'No missions of this kind',
      claim: 'Claim', claimAll: n => `Claim everything waiting (${n})`, achieve: 'Mark achieved',
      achieveNote: 'Moves the progress to the target the way the game counts it. Missions worked out from other records cannot be changed.',
      markClaimed: 'Mark claimed without the reward', unclaim: 'Make claimable again',
      claimAllTitle: kind => `Claim every ${kind} mission waiting?`, claimAllBody: 'The rewards arrive as when claimed in the game.',
      claimed: 'Claimed.', claimedN: n => `Claimed ${n}.`, achieved: 'Marked achieved.', marked: 'Marked claimed.', unclaimed: 'Claimable again.',
      activeness: 'Activeness', activenessDaily: 'Today\'s activeness', activenessWeekly: 'This week\'s activeness',
      milestones: (got, all) => `${got} / ${all} rewards claimed`, setActiveness: 'Change activeness', claimActiveness: 'Claim rewards reached',
      resetActiveness: 'Make activeness rewards claimable again', periodReset: 'A new day or week began, so the missions were refreshed as the game does.',
      needOffline: 'Close the game to see this', needOfflineText: 'Missions are worked out the way the game does, so they open only while the game is closed.',
      rooms: 'Rooms', characters: 'Characters', openMore: 'Open a room', lockedN: n => `${n} rooms locked`, fullBoth: 'Mood and vitality to 100', closed: 'Locked', open: 'Open', freeRoom: 'Free from the start',
      roomMeta: (c, cap, f) => `Characters ${c} / ${cap} · furniture ${f}`, openRoom: 'Open this room', openRoomBody: 'The item it costs is not used. Its starting furniture comes with it.',
      openRoomOk: 'Open', rename: 'Rename', roomName: 'Room name', nameLimit: n => `Up to ${n} characters`,
      notInDorm: 'Not in the dorm', inRoom: name => name, moodVitality: (m, v) => `Mood ${m} · vitality ${v}`, working: 'At work',
      mood: 'Mood', vitality: 'Vitality', room: 'Room', none: 'None', fillAll: 'Set everyone\'s mood and vitality to 100',
      fillAllTitle: 'Set everyone\'s mood and vitality to 100?', fillAllOk: 'Set to 100', dormSaved: 'Changed.', roomOpened: 'Room opened.',
      furnitureNote: (all, stored) => `${all} pieces of furniture (${stored} stored). Add or remove furniture under Looks and collections.`,
      team: n => `Team ${n}`, prefab: 'Saved teams', position: n => `Position ${n}`, leader: 'Leader', firstFight: 'Goes in first', empty: 'Empty',
      teamName: 'Team name', teamNote: 'Pick from owned characters. A character fills one position only.', teamSaved: 'Team changed.',
      deletePrefab: 'Delete this saved team', deletePrefabBody: 'It leaves the game\'s saved teams. You can undo it from History.', prefabDeleted: 'Deleted.',
      noTeams: 'No teams yet', noTeamsText: 'They appear here after the first team is set in the game.',
      friendList: 'Friends', applications: 'Requests received', blocked: 'Blocked', noFriends: 'No friends',
      friendMeta: (uid, lv) => `UID ${uid}` + (lv ? ` · level ${lv}` : ''), missingPlayer: '(no such player)', since: t => `since ${t}`,
      remark: 'Note', remarkNote: n => `Up to ${n} characters. Empty removes it.`, saveRemark: 'Save note', removeFriend: 'Remove friend',
      removeFriendBody: 'They lose this friend too. You can undo it from History.', removed: 'Removed.',
      accept: 'Accept', refuse: 'Refuse', accepted: 'Now friends.', refused: 'Refused.', unblock: 'Unblock', unblocked: 'Unblocked.',
      sendRequest: 'Send a friend request', targetUid: 'Their UID', sent: 'Request sent.', send: 'Send',
      drawGroups: 'Records by research', drawCounts: 'Counts by research', records: n => `${n} records`, todayTotal: (d, a) => `Today ${d} · total ${a}`,
      clearHistory: 'Clear this research\'s history', clearHistoryBody: 'It leaves the game\'s research records. Pity counts stay.', historyCleared: 'History cleared.',
      resetToday: 'Set today\'s count to 0', todayReset: 'Today\'s count is 0.', noDraws: 'No research drawn yet',
      freeTickets: n => `${n} free research tickets`, latest: 'Latest results',
      noGuild: 'Not in a guild', guildMetaLine: (lv, n) => `Level ${lv} · ${n} members`, rank: 'Position', joined: 'Joined',
      leaderTag: 'Leader', cooldown: 'Wait before joining again', cooldownUntil: t => `until ${t}`, noCooldown: 'Can join now',
      clearCooldown: 'Remove the wait', cooldownCleared: 'The player can join now.',
      guildNote: 'The guild itself (name, members) is shared with other players, so it is not changed here.',
      errors: {
        'not-achieved': 'Not achieved yet.', derived: 'This mission\'s progress comes from other records (stages, characters, ...), so it cannot be set here.',
        'bad-task': 'That mission is not open now.', 'not-claimed': 'Not claimed yet.', 'nothing-to-claim': 'Nothing to claim.',
        'game-refused': 'The game refused this step: ', 'bad-room': 'There is no such room.', 'room-full': 'That room is full.',
        working: 'That character is at work in the dorm.', 'bad-team': 'That team is not valid: ',
        self: 'Not to the player themself.', 'not-friend': 'Not a friend.',
        'no-application': 'That request is gone.', 'friends-full': 'The friend list is full.', 'their-friends-full': 'Their friend list is full.',
        blocked: 'One of them has blocked the other.', 'not-blocked': 'Not blocked.', 'too-soon': 'Too soon to send another request.',
        'their-applications-full': 'They have too many requests waiting.', 'daily-limit': 'Today\'s request limit is reached.', 'bad-player': 'That UID is not valid.',
        'no-cooldown': 'The player can already join.',
      },
    },
  
    'zh-CN': {
      hubRest: '日常与记录', findOption: '按名称筛选', current: '已选择',
      missions: '任务', missionsMeta: '进度、达成、领取奖励',
      dorm: '宿舍', dormMeta: '房间、居住成员、心情与活力',
      teams: '编队', teamsMeta: '队员与队长',
      friends: '好友', friendsMeta: '好友、申请、屏蔽',
      draws: '研发记录', drawsMeta: '抽卡记录与今日计数',
      guild: '公会', guildMeta: '公会关系与再次加入的冷却',
      kinds: { daily: '日常', weekly: '周常', achievement: '成就', story: '剧情', dorm: '宿舍', other: '其他' },
      filters: { all: '全部', achieved: '可领取', active: '进行中', finished: '已领取' },
      missionNote: '只有「领取」会发奖励，其他步骤都不会发。',
      findMission: '任务名称或 ID', states: { 1: '进行中', 3: '可领取', 4: '已领取' },
      waitingN: n => `${n} 项可领取`, progress: (v, n) => `${v} / ${n}`, shownOf: (n, all) => `显示 ${n} / ${all}`, noneHere: '这一类没有任务',
      claim: '领取', claimAll: n => `领取全部可领取的（${n}）`, achieve: '标记为已达成',
      achieveNote: '按游戏的计算方式把进度直接推到目标值。由其他记录推算的任务无法修改。',
      markClaimed: '标记为已领取（不发奖励）', unclaim: '设为可领取',
      claimAllTitle: kind => `领取全部可领取的${kind}任务？`, claimAllBody: '奖励会像在游戏里领取那样到账。',
      claimed: '已领取。', claimedN: n => `已领取 ${n} 项。`, achieved: '已标记为达成。', marked: '已标记为领取。', unclaimed: '已设为可领取。',
      activeness: '活跃度', activenessDaily: '今日活跃度', activenessWeekly: '本周活跃度',
      milestones: (got, all) => `已领 ${got} / ${all} 档奖励`, setActiveness: '修改活跃度', claimActiveness: '领取已达成档位',
      resetActiveness: '让活跃度奖励可重新领取', periodReset: '新的日/周已开始，任务已按游戏的方式刷新。',
      needOffline: '需要关闭游戏才能查看', needOfflineText: '任务按游戏的方式推算，所以只在游戏关闭时才能打开。',
      rooms: '房间', characters: '构造体', openMore: '开启房间', lockedN: n => `${n} 个房间未开启`, fullBoth: '心情与活力全满', closed: '未开启', open: '已开启', freeRoom: '初始免费',
      roomMeta: (c, cap, f) => `构造体 ${c} / ${cap} · 家具 ${f}`, openRoom: '开启这个房间', openRoomBody: '所需道具不扣除，同时附赠该房间的初始家具。',
      openRoomOk: '开启', rename: '改名', roomName: '房间名称', nameLimit: n => `最多 ${n} 个字符`,
      notInDorm: '不在宿舍', inRoom: name => name, moodVitality: (m, v) => `心情 ${m} · 活力 ${v}`, working: '打工中',
      mood: '心情', vitality: '活力', room: '房间', none: '无', fillAll: '把所有人的心情与活力设为 100',
      fillAllTitle: '把所有人的心情与活力都设为 100？', fillAllOk: '设为 100', dormSaved: '已修改。', roomOpened: '房间已开启。',
      furnitureNote: (all, stored) => `共 ${all} 件家具（库存 ${stored} 件）。家具的增删请在「外观与收藏」里进行。`,
      team: n => `编队 ${n}`, prefab: '已保存编队', position: n => `位置 ${n}`, leader: '队长', firstFight: '首发', empty: '空',
      teamName: '编队名称', teamNote: '从已拥有的构造体中选择。一个构造体只能占一个位置。', teamSaved: '编队已修改。',
      deletePrefab: '删除这个已保存编队', deletePrefabBody: '它会从游戏的保存编队中移除。可在变更记录里撤回。', prefabDeleted: '已删除。',
      noTeams: '还没有编队', noTeamsText: '在游戏里设置第一个编队后会显示在这里。',
      friendList: '好友', applications: '收到的申请', blocked: '已屏蔽', noFriends: '还没有好友',
      friendMeta: (uid, lv) => `UID ${uid}` + (lv ? ` · 等级 ${lv}` : ''), missingPlayer: '（没有该玩家）', since: t => `自 ${t} 起`,
      remark: '备注', remarkNote: n => `最多 ${n} 个字符。留空即删除。`, saveRemark: '保存备注', removeFriend: '删除好友',
      removeFriendBody: '对方也会失去这个好友。可在变更记录里撤回。', removed: '已删除。',
      accept: '通过', refuse: '拒绝', accepted: '已成为好友。', refused: '已拒绝。', unblock: '取消屏蔽', unblocked: '已取消屏蔽。',
      sendRequest: '发送好友申请', targetUid: '对方 UID', sent: '申请已发送。', send: '发送',
      drawGroups: '按研发分类的记录', drawCounts: '按研发分类的计数', records: n => `${n} 条记录`, todayTotal: (d, a) => `今日 ${d} · 合计 ${a}`,
      clearHistory: '清空这个研发的记录', clearHistoryBody: '它会从游戏的研发记录中移除。保底计数保持不变。', historyCleared: '记录已清空。',
      resetToday: '把今日计数设为 0', todayReset: '今日计数已为 0。', noDraws: '还没有研发记录',
      freeTickets: n => `${n} 张免费研发券`, latest: '最新结果',
      noGuild: '没有加入公会', guildMetaLine: (lv, n) => `等级 ${lv} · ${n} 名成员`, rank: '职位', joined: '加入时间',
      leaderTag: '会长', cooldown: '再次加入的等待时间', cooldownUntil: t => `至 ${t}`, noCooldown: '现在就能加入',
      clearCooldown: '清除等待时间', cooldownCleared: '该玩家现在可以加入了。',
      guildNote: '公会本身（名称、成员）与其他玩家共享，因此不在这里修改。',
      errors: {
        'not-achieved': '尚未达成。', derived: '这个任务的进度来自其他记录（关卡、构造体等），无法在这里设置。',
        'bad-task': '该任务当前未开放。', 'not-claimed': '尚未领取。', 'nothing-to-claim': '没有可领取的任务。',
        'game-refused': '游戏拒绝了这一步：', 'bad-room': '没有这个房间。', 'room-full': '这个房间已满。',
        working: '那个构造体在宿舍里打工。', 'bad-team': '这个编队无效：',
        self: '不能对自己操作。', 'not-friend': '不是好友。',
        'no-application': '该申请已不存在。', 'friends-full': '好友位已满。', 'their-friends-full': '对方的好友位已满。',
        blocked: '双方中有一方屏蔽了对方。', 'not-blocked': '未被屏蔽。', 'too-soon': '刚刚才发过申请，请稍等。',
        'their-applications-full': '对方的待处理申请太多。', 'daily-limit': '今日申请次数已达上限。', 'bad-player': '该 UID 无效。',
        'no-cooldown': '该玩家本来就能加入。',
      },
    },
  };
  const S = STRINGS[T.lang] || STRINGS.en;
  Object.assign(T.errors, S.errors);
  const t = (key, ...args) => Object.prototype.hasOwnProperty.call(S, key)
    ? (typeof S[key] === 'function' ? S[key](...args) : S[key]) : A.t(key, ...args);
  const save = (uid, path, body, button, message) => A.writePlayer(uid, path, body, button, message);
  const q = (path, params) => api('GET', path + '?' + new URLSearchParams(params));
  const btn = (label, cls, onclick, ic) => el('button', { class: 'btn' + (cls ? ' ' + cls : ''), type: 'button', onclick }, ic ? icon(ic) : null, label);
  /** A thin bar for a count against its target (width through the CSSOM, which the page's CSP allows). */
  function meter(value, max) {
    const fill = el('span', { class: 'fill' });
    fill.style.width = `${Math.round(100 * Math.min(value / Math.max(max, 1), 1))}%`;
    return el('span', { class: 'meter', role: 'img', 'aria-label': `${value} / ${max}` }, fill);
  }
  const stateTag = s => el('span', { class: 'tag' + (s === 3 ? ' brand' : s === 4 ? ' good' : '') }, S.states[s] || S.states[1]);

  // ---- missions ----
  const missionUi = new Map(); // uid -> { kind, filter, query }
  A.route('/p/:uid/missions', async ({ uid }, seq) => {
    const ui = missionUi.get(uid) || { kind: 'daily', filter: 'all', query: '' };
    missionUi.set(uid, ui);
    A.screen(seq, { title: t('missions'), back: `/p/${uid}`, body: skeleton(8) });
    const p = await A.player(uid);
    const fetchKind = () => q('/player/missions', { uid, kind: ui.kind, filter: ui.filter === 'all' ? '' : ui.filter, q: ui.query }).then(r => r.missions);
    let data;
    try {
      data = await fetchKind();
    } catch (e) {
      if (e.code === 'game-online' || e.code === 'restart-required') {
        A.screen(seq, { title: t('missions'), subtitle: p.profile.name, back: `/p/${uid}`, body: empty(t('needOffline'), e.code === 'game-online' ? t('needOfflineText') : e.message) });
        return;
      }
      throw e;
    }
    if (data.periodReset) toast(t('periodReset'));
    const kinds = Object.keys(S.kinds).filter(k => k !== 'other' || (data.totals.other || 0) > 0);
    const kindHolder = el('div', { class: 'padded' });
    const activenessHolder = el('div');
    const listHolder = el('div');
    const filterHolder = el('div', { class: 'padded' });
    let pending = 0;
    async function reload() {
      const mine = ++pending;
      listHolder.fill(skeleton(6));
      try { data = await fetchKind(); } catch (e) { fail(e); return; }
      if (mine === pending) draw();
    }
    const search = A.searchField(t('findMission'), v => { ui.query = v; reload(); }, { delay: 350 });
    search.input.value = ui.query;
    function draw() {
      kindHolder.fill(A.chips(kinds.map(k => ({ value: k, label: data.achieved[k] ? [S.kinds[k], el('span', { class: 'tag brand', 'aria-label': t('waitingN', data.achieved[k]) }, fmt(data.achieved[k]))] : S.kinds[k] })), ui.kind,
        k => { ui.kind = k; ui.filter = 'all'; ui.query = ''; search.input.value = ''; reload(); }, t('missions')).node);
      filterHolder.fill(A.segmented(Object.keys(S.filters).map(f => ({ value: f, label: S.filters[f] })), ui.filter, f => { ui.filter = f; reload(); }, t('missions')));
      activenessHolder.fill((ui.kind === 'daily' || ui.kind === 'weekly')
        ? data.activeness.filter(a => a.type === (ui.kind === 'daily' ? 1 : 2)).map(a => activenessCard(uid, a)) : null);
      const rows = data.tasks.map(m => row({
        title: m.title, chevron: true,
        meta: el('span', {}, m.desc ? el('span', { class: 'desc' }, m.desc) : null,
          el('span', {}, t('progress', fmt(Math.min(m.value, m.target)), fmt(m.target))), meter(m.value, m.target)),
        end: stateTag(m.state),
        onclick: () => missionSheet(uid, m),
      }));
      listHolder.fill(rows.length ? section(data.matched > rows.length ? t('shownOf', fmt(rows.length), fmt(data.matched)) : null, list(rows)) : empty(t('noneHere')));
      const waiting = data.achieved[ui.kind] || 0;
      A.setBar(waiting ? btn(t('claimAll', fmt(waiting)), 'primary', async () => {
        if (await confirm({ title: t('claimAllTitle', S.kinds[ui.kind]), body: t('claimAllBody'), ok: t('claim') }))
          save(uid, '/player/missions/claim-all', { kind: ui.kind }, null, r => t('claimedN', fmt(r ? r.changed : 0)));
      }, 'check') : null);
    }
    A.screen(seq, {
      title: t('missions'), subtitle: p.profile.name, back: `/p/${uid}`,
      body: [kindHolder, el('p', { class: 'note' }, t('missionNote')), activenessHolder, el('div', { class: 'searchbar' }, search.node), filterHolder, listHolder],
    });
    draw();
  });

  function missionSheet(uid, m) {
    const actions = [];
    const act = (label, cls, path, msg, ic) => {
      const b = btn(label, cls, async () => { if (await save(uid, path, { id: m.id }, b, msg) !== undefined) s.close(); }, ic);
      actions.push(b);
    };
    if (m.state === 3) act(t('claim'), 'primary', '/player/missions/claim', t('claimed'), 'check');
    if (m.state !== 3 && m.state !== 4) act(t('achieve'), 'primary', '/player/missions/achieve', t('achieved'), 'bolt');
    if (m.state !== 4) act(t('markClaimed'), '', '/player/missions/mark-claimed', t('marked'));
    if (m.state === 4) act(t('unclaim'), '', '/player/missions/unclaim', t('unclaimed'), 'undo');
    const s = sheet({
      title: m.title, sub: `ID ${m.id} · ${S.states[m.state] || ''}`,
      body: el('div', { class: 'form' },
        m.desc ? el('p', {}, m.desc) : null,
        el('div', { class: 'field' }, el('span', {}, t('progress', fmt(Math.min(m.value, m.target)), fmt(m.target))), meter(m.value, m.target)),
        m.state !== 3 && m.state !== 4 ? el('p', { class: 'note' }, t('achieveNote')) : null,
        el('div', { class: 'stack' }, actions)),
    });
  }

  function activenessCard(uid, a) {
    const got = a.milestones.filter((_, i) => (a.claimedMask & (1 << i)) !== 0).length;
    const title = a.type === 1 ? t('activenessDaily') : t('activenessWeekly');
    return section(t('activeness'), list([row({
      lead: 'star', title, chevron: true,
      meta: el('span', {}, el('span', {}, `${fmt(a.value)} / ${fmt(a.max)} · ${t('milestones', got, a.milestones.length)}`), meter(a.value, a.max)),
      onclick: () => {
        const st = A.stepper(a.value, { min: 0, max: a.max, label: title });
        const ok = btn(t('save'), 'primary');
        const reachable = a.milestones.filter((m, i) => m <= a.value && (a.claimedMask & (1 << i)) === 0).length;
        const claim = reachable ? btn(t('claimActiveness'), '', null, 'check') : null;
        const reset = got ? btn(t('resetActiveness'), '', null, 'undo') : null;
        const s = sheet({ title, sub: t('milestones', got, a.milestones.length), body: el('div', { class: 'form' },
          el('label', { class: 'field' }, el('span', {}, t('setActiveness')), st.node),
          el('div', { class: 'chips' }, a.milestones.map(n => el('button', { class: 'chip', type: 'button', onclick: () => st.set(n) }, String(n)))),
          el('div', { class: 'stack' }, claim, reset)), footer: [ok] });
        ok.addEventListener('click', async () => {
          if (st.read() === a.value) { await s.close(); return; }
          if (await save(uid, '/player/activeness', { type: a.type, value: st.read() }, ok) !== undefined) s.close();
        });
        if (claim) claim.addEventListener('click', async () => { if (await save(uid, '/player/activeness/claim', { type: a.type }, claim, t('claimed')) !== undefined) s.close(); });
        if (reset) reset.addEventListener('click', async () => { if (await save(uid, '/player/activeness/reset', { type: a.type }, reset, t('unclaimed')) !== undefined) s.close(); });
      },
    })]));
  }

  // ---- dormitory ----
  A.route('/p/:uid/dorm', async ({ uid }, seq) => {
    A.screen(seq, { title: t('dorm'), back: `/p/${uid}`, body: skeleton(6) });
    const [p, d] = await Promise.all([A.player(uid), q('/player/dorm', { uid }).then(r => r.dorm)]);
    const roomName = id => (d.rooms.find(r => r.id === id) || {}).name;
    const openRooms = d.rooms.filter(r => r.unlocked);
    const lockedRooms = d.rooms.filter(r => !r.unlocked);
    const rooms = openRooms.map(r => row({
      lead: 'archive', title: r.name, chevron: true, meta: t('roomMeta', fmt(r.characters), fmt(r.capacity), fmt(r.furniture)),
      onclick: () => roomSheet(uid, r, d),
    })).concat(lockedRooms.length ? [row({
      lead: 'plus', title: t('openMore'), meta: t('lockedN', fmt(lockedRooms.length)), chevron: true, onclick: () => lockedSheet(uid, lockedRooms),
    })] : []);
    const chars = d.characters.map(c => row({
      title: c.name, chevron: true,
      meta: `${c.roomId > 0 ? roomName(c.roomId) || '#' + c.roomId : t('notInDorm')} · ${t('moodVitality', c.mood, c.vitality)}`,
      end: c.working ? el('span', { class: 'tag' }, t('working')) : null,
      onclick: () => dormCharSheet(uid, c, d),
    }));
    A.screen(seq, {
      title: t('dorm'), subtitle: p.profile.name, back: `/p/${uid}`,
      body: [
        section(t('rooms'), list(rooms)),
        el('p', { class: 'note' }, t('furnitureNote', fmt(d.furnitureTotal), fmt(d.furnitureStored))),
        section(t('characters'), chars.length ? list(chars) : empty(t('noGameDataTitle'))),
      ],
      bar: chars.length ? btn(t('fillAll'), 'primary', async () => {
        if (await confirm({ title: t('fillAllTitle'), ok: t('fillAllOk') })) save(uid, '/player/dorm/character', { mood: 100, vitality: 100 }, null, t('dormSaved'));
      }, 'bolt') : null,
    });
  });

  function lockedSheet(uid, locked) {
    const s = sheet({ title: t('openMore'), sub: t('openRoomBody'), full: locked.length > 6, body: list(locked.map(r => row({
      lead: 'archive', title: r.name, meta: r.free ? t('freeRoom') : null, end: el('span', { class: 'tag' }, t('closed')),
      onclick: async () => { if (await save(uid, '/player/dorm/room', { id: r.id }, null, t('roomOpened')) !== undefined) s.close(); },
    }))) });
  }

  function roomSheet(uid, r, d) {
    const input = el('input', { type: 'text', value: r.name, maxlength: String(d.nameLength), 'aria-label': t('roomName'), autocomplete: 'off' });
    const ok = btn(t('save'), 'primary');
    const s = sheet({ title: r.name, sub: t('roomMeta', fmt(r.characters), fmt(r.capacity), fmt(r.furniture)), body: el('div', { class: 'form' },
      el('label', { class: 'field' }, el('span', {}, t('roomName')), input, el('small', {}, t('nameLimit', d.nameLength)))), footer: [ok] });
    ok.addEventListener('click', async () => {
      const name = input.value.trim();
      if (name === r.name) { await s.close(); return; }
      if (await save(uid, '/player/dorm/rename', { id: r.id, name }, ok, t('dormSaved')) !== undefined) s.close();
    });
  }

  function dormCharSheet(uid, c, d) {
    let room = c.roomId > 0 ? c.roomId : 0;
    const open = d.rooms.filter(r => r.unlocked);
    const roomChips = A.chips([{ value: 0, label: t('none') }].concat(open.map(r => ({ value: r.id, label: r.name }))), room, v => { room = v; }, t('room'));
    const mood = A.stepper(c.mood, { min: 0, max: 100, label: t('mood') });
    const vit = A.stepper(c.vitality, { min: 0, max: 100, label: t('vitality') });
    const ok = btn(t('save'), 'primary');
    const s = sheet({ title: c.name, sub: t('moodVitality', c.mood, c.vitality), body: el('div', { class: 'form' },
      el('div', { class: 'field' }, el('span', {}, t('room')), roomChips.node),
      el('label', { class: 'field' }, el('span', {}, t('mood')), mood.node),
      el('label', { class: 'field' }, el('span', {}, t('vitality')), vit.node),
      el('div', { class: 'chips' }, el('button', { class: 'chip', type: 'button', onclick: () => { mood.set(100); vit.set(100); } }, t('fullBoth')))), footer: [ok] });
    ok.addEventListener('click', async () => {
      const wantRoom = room;
      const changes = [];
      if (wantRoom !== (c.roomId > 0 ? c.roomId : 0)) changes.push(['/player/dorm/place', { characterId: c.id, roomId: wantRoom }]);
      if (mood.read() !== c.mood || vit.read() !== c.vitality)
        changes.push(['/player/dorm/character', { characterId: c.id, mood: mood.read(), vitality: vit.read() }]);
      if (!changes.length) { await s.close(); return; }
      for (const [path, body] of changes) if (await save(uid, path, body, ok, t('dormSaved')) === undefined) return;
      s.close();
    });
  }

  // ---- teams ----
  A.route('/p/:uid/teams', async ({ uid }, seq) => {
    A.screen(seq, { title: t('teams'), back: `/p/${uid}`, body: skeleton(5) });
    const [p, teams] = await Promise.all([A.player(uid), q('/player/teams', { uid }).then(r => r.teams)]);
    const names = new Map(p.characters.map(c => [c.id, A.nameOf(c)]));
    const who = id => id ? names.get(id) || '#' + id : t('empty');
    const groups = teams.filter(x => !x.prefab);
    const prefabs = teams.filter(x => x.prefab);
    const teamRow = x => row({
      lead: 'players', title: x.name || t('team', x.id), chevron: true,
      meta: x.members.map((id, i) => who(id) + (i + 1 === x.captainPos ? `（${t('leader')}）` : '')).join(' / '),
      onclick: () => x.prefab ? prefabSheet(uid, x) : teamSheet(uid, x, p, names),
    });
    A.screen(seq, {
      title: t('teams'), subtitle: p.profile.name, back: `/p/${uid}`,
      body: teams.length ? [
        groups.length ? section(t('teams'), list(groups.map(teamRow))) : null,
        prefabs.length ? section(t('prefab'), list(prefabs.map(teamRow))) : null,
      ] : empty(t('noTeams'), t('noTeamsText')),
    });
  });

  function teamSheet(uid, x, p, names) {
    const members = x.members.slice();
    let captain = x.captainPos || 1, first = x.firstFightPos || 1;
    const holder = el('div', { class: 'form-stack' });
    const nameInput = el('input', { type: 'text', value: x.name || '', maxlength: '32', 'aria-label': t('teamName'), autocomplete: 'off' });
    const draw = () => holder.fill([
      el('p', { class: 'note' }, t('teamNote')),
      list([1, 2, 3].map(pos => row({
        lead: el('span', { class: 'pos' }, String(pos)), title: members[pos - 1] ? names.get(members[pos - 1]) || '#' + members[pos - 1] : t('empty'),
        meta: [pos === captain ? t('leader') : null, pos === first ? t('firstFight') : null].filter(Boolean).join(' · ') || null, chevron: true,
        onclick: () => pickMember(pos),
      }))),
      el('div', { class: 'field' }, el('span', {}, t('leader')),
        A.segmented([1, 2, 3].map(n => ({ value: n, label: t('position', n) })), captain, v => { captain = v; draw(); }, t('leader'))),
      el('div', { class: 'field' }, el('span', {}, t('firstFight')),
        A.segmented([1, 2, 3].map(n => ({ value: n, label: t('position', n) })), first, v => { first = v; draw(); }, t('firstFight'))),
    ]);
    const pickMember = pos => {
      const holder2 = el('div');
      let query = '';
      const options = [{ id: 0, name: t('empty') }].concat(p.characters.map(c => ({ id: c.id, name: A.nameOf(c), meta: `Lv ${c.level} · ID ${c.id}` })));
      const drawPick = () => holder2.fill(list(options.filter(o => !query || o.id === 0 || o.name.toLowerCase().includes(query.toLowerCase()) || String(o.id) === query)
        .slice(0, 120).map(o => row({
          title: o.name, meta: o.meta || null, cls: members[pos - 1] === o.id ? 'selected' : '',
          end: members[pos - 1] === o.id ? el('span', { class: 'tag brand' }, t('current')) : null,
          onclick: async () => {
            const at = members.indexOf(o.id);
            if (o.id && at >= 0 && at !== pos - 1) members[at] = members[pos - 1]; // swap, as the game does
            members[pos - 1] = o.id;
            await ps.close(); draw();
          },
        }))));
      const search = A.searchField(t('findOption'), v => { query = v; drawPick(); });
      const ps = sheet({ title: t('position', pos), full: true, body: [el('div', { class: 'searchbar' }, search.node), holder2] });
      drawPick();
    };
    draw();
    const ok = btn(t('save'), 'primary');
    const s = sheet({ title: x.name || t('team', x.id), full: true, body: el('div', { class: 'form' },
      holder,
      el('label', { class: 'field' }, el('span', {}, t('teamName')), nameInput)), footer: [ok] });
    ok.addEventListener('click', async () => {
      const body = { id: x.id, members, captainPos: captain, firstFightPos: first };
      if (nameInput.value.trim() !== (x.name || '')) body.name = nameInput.value.trim();
      if (await save(uid, '/player/team', body, ok, t('teamSaved')) !== undefined) s.close();
    });
  }

  function prefabSheet(uid, x) {
    confirm({ title: t('deletePrefab'), body: `${x.name || t('team', x.id)} — ${t('deletePrefabBody')}`, ok: t('deletePrefab'), danger: true })
      .then(yes => { if (yes) save(uid, '/player/team/prefab/delete', { id: x.id }, null, t('prefabDeleted')); });
  }

  // ---- friends ----
  A.route('/p/:uid/friends', async ({ uid }, seq) => {
    A.screen(seq, { title: t('friends'), back: `/p/${uid}`, body: skeleton(5) });
    const [p, social] = await Promise.all([A.player(uid), q('/player/social', { uid }).then(r => r.social)]);
    const label = f => f.remark ? `${f.remark}（${f.name || t('missingPlayer')}）` : (f.exists ? f.name || `UID ${f.id}` : t('missingPlayer'));
    const friends = social.friends.map(f => row({
      lead: 'person', title: label(f), meta: `${t('friendMeta', f.id, f.level)} · ${t('since', unixTime(f.since))}`, chevron: true,
      onclick: () => friendSheet(uid, f, social),
    }));
    const apps = social.applications.map(f => row({
      lead: 'mail', title: label(f), meta: t('friendMeta', f.id, f.level), chevron: true,
      onclick: () => {
        const yes = btn(t('accept'), 'primary'), no = btn(t('refuse'));
        const s = sheet({ title: label(f), sub: t('friendMeta', f.id, f.level), footer: [no, yes] });
        yes.addEventListener('click', async () => { if (await save(uid, '/player/friend/answer', { id: f.id, accept: true }, yes, t('accepted')) !== undefined) s.close(); });
        no.addEventListener('click', async () => { if (await save(uid, '/player/friend/answer', { id: f.id, accept: false }, no, t('refused')) !== undefined) s.close(); });
      },
    }));
    const blocked = social.blocked.map(f => row({
      lead: 'alert', title: label(f), meta: t('friendMeta', f.id, f.level), chevron: true,
      onclick: async () => { if (await confirm({ title: t('unblock'), body: label(f), ok: t('unblock') })) save(uid, '/player/friend/unblock', { id: f.id }, null, t('unblocked')); },
    }));
    A.screen(seq, {
      title: t('friends'), subtitle: p.profile.name, back: `/p/${uid}`,
      body: [
        section(t('friendList'), friends.length ? list(friends) : empty(t('noFriends'))),
        apps.length ? section(t('applications'), list(apps)) : null,
        blocked.length ? section(t('blocked'), list(blocked)) : null,
      ],
      bar: btn(t('sendRequest'), 'primary', () => applySheet(uid), 'plus'),
    });
  });

  function friendSheet(uid, f, social) {
    const input = el('input', { type: 'text', value: f.remark || '', maxlength: String(social.remarkLength), 'aria-label': t('remark'), autocomplete: 'off' });
    const ok = btn(t('saveRemark'), 'primary');
    const remove = btn(t('removeFriend'), 'danger', null, 'trash');
    const s = sheet({ title: f.name || `UID ${f.id}`, sub: t('friendMeta', f.id, f.level), body: el('div', { class: 'form' },
      el('label', { class: 'field' }, el('span', {}, t('remark')), input, el('small', {}, t('remarkNote', social.remarkLength))),
      el('div', { class: 'stack' }, remove)), footer: [ok] });
    ok.addEventListener('click', async () => {
      if (input.value.trim() === (f.remark || '')) { await s.close(); return; }
      if (await save(uid, '/player/friend/remark', { id: f.id, remark: input.value.trim() }, ok) !== undefined) s.close();
    });
    remove.addEventListener('click', async () => {
      await s.close();
      if (await confirm({ title: t('removeFriend'), body: t('removeFriendBody'), ok: t('removeFriend'), danger: true }))
        save(uid, '/player/friend/remove', { id: f.id }, null, t('removed'));
    });
  }

  function applySheet(uid) {
    const input = el('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', 'aria-label': t('targetUid'), autocomplete: 'off' });
    const ok = btn(t('send'), 'primary');
    const s = sheet({ title: t('sendRequest'), body: el('div', { class: 'form' },
      el('label', { class: 'field' }, el('span', {}, t('targetUid')), input)), footer: [ok] });
    setTimeout(() => input.focus(), 60);
    ok.addEventListener('click', async () => {
      const id = parseInt(input.value.replace(/[^0-9]/g, ''), 10);
      if (!id) { toast(S.errors['bad-player'], { bad: true }); return; }
      if (await save(uid, '/player/friend/apply', { id }, ok, t('sent')) !== undefined) s.close();
    });
  }

  // ---- research records ----
  A.route('/p/:uid/draws', async ({ uid }, seq) => {
    A.screen(seq, { title: t('draws'), back: `/p/${uid}`, body: skeleton(5) });
    const [p, d] = await Promise.all([A.player(uid), q('/player/draws', { uid }).then(r => r.draws)]);
    const groups = d.groups.map(g => row({
      lead: 'history', title: g.name, meta: t('records', fmt(g.records)), chevron: true, onclick: () => drawGroupSheet(uid, g),
    }));
    const counts = d.counts.map(c => row({
      lead: 'star', title: c.name, meta: `ID ${c.drawId} · ${t('todayTotal', fmt(c.today), fmt(c.total))}`, chevron: c.today > 0,
      onclick: c.today > 0 ? async () => {
        if (await confirm({ title: t('resetToday'), body: `${c.name} · ${t('todayTotal', fmt(c.today), fmt(c.total))}`, ok: t('resetToday') }))
          save(uid, '/player/draws/today', { id: c.drawId }, null, t('todayReset'));
      } : null,
    }));
    A.screen(seq, {
      title: t('draws'), subtitle: p.profile.name, back: `/p/${uid}`,
      body: groups.length || counts.length ? [
        groups.length ? section(t('drawGroups'), list(groups)) : null,
        counts.length ? section(t('drawCounts'), list(counts)) : null,
        el('p', { class: 'note' }, t('freeTickets', fmt(d.freeTickets))),
      ] : empty(t('noDraws')),
    });
  });

  function drawGroupSheet(uid, g) {
    const clear = btn(t('clearHistory'), 'danger', null, 'trash');
    const s = sheet({ title: g.name, sub: t('records', fmt(g.records)), full: true, body: [
      section(t('latest'), list(g.latest.map(r => row({ title: r.count > 1 ? `${r.name} ×${fmt(r.count)}` : r.name, meta: unixTime(r.time) })))),
    ], footer: [clear] });
    clear.addEventListener('click', async () => {
      await s.close();
      if (await confirm({ title: t('clearHistory'), body: t('clearHistoryBody'), ok: t('clearHistory'), danger: true }))
        save(uid, '/player/draws/clear', { id: g.groupId }, null, t('historyCleared'));
    });
  }

  // ---- guild ----
  A.route('/p/:uid/guild', async ({ uid }, seq) => {
    A.screen(seq, { title: t('guild'), back: `/p/${uid}`, body: skeleton(3) });
    const [p, g] = await Promise.all([A.player(uid), q('/player/guild', { uid }).then(r => r.guild)]);
    const now = Date.now() / 1000;
    const waiting = g.joinCooldownEnd > now;
    A.screen(seq, {
      title: t('guild'), subtitle: p.profile.name, back: `/p/${uid}`,
      body: [
        g.guildId ? el('div', { class: 'hero' }, el('h2', {}, g.name || `#${g.guildId}`),
          el('div', { class: 'facts' },
            el('span', {}, t('guildMetaLine', fmt(g.level), fmt(g.members))),
            el('span', {}, t('rank'), ' ', el('b', {}, g.leader ? t('leaderTag') : g.rankName || `#${g.rank}`)),
            el('span', {}, t('joined'), ' ', el('b', {}, unixTime(g.joinedAt))))) : empty(t('noGuild')),
        section(null, list([row({ lead: 'history', title: t('cooldown'), meta: waiting ? t('cooldownUntil', unixTime(g.joinCooldownEnd)) : t('noCooldown') })])),
        el('p', { class: 'note' }, t('guildNote')),
      ],
      bar: waiting ? btn(t('clearCooldown'), 'primary', () => save(uid, '/player/guild/cooldown', {}, null, t('cooldownCleared')), 'undo') : null,
    });
  });

  // ---- the hub section and search entries ----
  A.hubAdd({ slot: 'life', title: () => t('hubRest'), rows: (uid, p) => {
    if (!p.hasInventory || !p.hasCharacters) return null;
    const go = sub => () => A.go(`/p/${uid}/${sub}`);
    return [
      row({ lead: 'check', title: t('missions'), meta: t('missionsMeta'), chevron: true, onclick: go('missions') }),
      row({ lead: 'archive', title: t('dorm'), meta: t('dormMeta'), chevron: true, onclick: go('dorm') }),
      row({ lead: 'players', title: t('teams'), meta: t('teamsMeta'), chevron: true, onclick: go('teams') }),
      row({ lead: 'person', title: t('friends'), meta: t('friendsMeta'), chevron: true, onclick: go('friends') }),
      row({ lead: 'history', title: t('draws'), meta: t('drawsMeta'), chevron: true, onclick: go('draws') }),
      row({ lead: 'flag', title: t('guild'), meta: t('guildMeta'), chevron: true, onclick: go('guild') }),
    ];
  } });
  A.searchAdd([
    ['missions', t('missions'), 'check'], ['dorm', t('dorm'), 'archive'], ['teams', t('teams'), 'players'],
    ['friends', t('friends'), 'person'], ['draws', t('draws'), 'history'], ['guild', t('guild'), 'flag'],
  ]);
})();
