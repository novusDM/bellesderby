// Texas Belles leaderboard: the rules, kept apart from where the scores are stored so they can be tested.
// One list per board. A list holds the best score for each "initials + character" pair, highest first.
export const BOARDS = ['rookie', 'allstar', 'legend', 'boss', 'pitch'];
const ACCEPT = BOARDS.concat(['test']);   // 'test' takes posts but is never listed: a safe way to check the live site works
const KEEP = 100, SHOW = 25;
const LIMIT = { score: 500000, hr: 300, long: 900 };
// three-letter combinations we will not put on a kids' scoreboard
const BLOCKED = ['ASS', 'A55', 'FUK', 'FUC', 'FCK', 'FUQ', 'FKU', 'SEX', 'S3X', 'TIT', 'CUM', 'KUM', 'FAG', 'NIG', 'N1G', 'KKK', 'DIK', 'DIC', 'D1K', 'COK', 'COC', 'KOK', 'PUS', 'JIZ', 'NAZ', 'HOE', 'H0E', 'WTF', 'STD', 'POO', 'PEE', 'BUM', 'XXX', 'VAG', 'SUK', 'SUC', 'CNT', 'KNT', 'JEW', 'GAY', 'FAT', 'DIE', 'KYS'];

const json = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const int = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const top = (list) => (list || []).slice(0, SHOW).map((e) => ({ tag: e.tag, player: e.player, score: e.score, hr: e.hr, long: e.long }));
const publicBoards = (data) => { const out = {}; BOARDS.forEach((b) => { out[b] = top(data[b]); }); return out; };

// store: { get(): Promise<object|null>, set(object): Promise }
export async function handle(req, store, opts) {
  try {
    if (req.method === 'GET') return json({ boards: publicBoards((await store.get()) || {}) });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const text = await req.text();
    if (text.length > 2000) return json({ error: 'too big' }, 413);
    let b; try { b = JSON.parse(text); } catch (e) { return json({ error: 'bad json' }, 400); }
    if (!b || typeof b !== 'object') return json({ error: 'bad json' }, 400);

    // the site owner can take an entry down:  { admin: "<key>", remove: { board, tag, player? } }
    if (b.admin !== undefined) {
      const key = opts && opts.adminKey;
      if (!key || b.admin !== key || !b.remove || ACCEPT.indexOf(b.remove.board) < 0) return json({ error: 'not allowed' }, 403);
      const data = (await store.get()) || {}, before = (data[b.remove.board] || []).length;
      data[b.remove.board] = (data[b.remove.board] || []).filter((e) => !(e.tag === b.remove.tag && (!b.remove.player || e.player === b.remove.player)));
      await store.set(data);
      return json({ ok: true, removed: before - data[b.remove.board].length });
    }

    const tag = String(b.tag || '').toUpperCase(), player = String(b.player || '');
    const score = int(b.score, LIMIT.score), hr = int(b.hr, LIMIT.hr), long = int(b.long || 0, LIMIT.long);
    if (ACCEPT.indexOf(b.board) < 0 || !/^[a-z]{2,12}$/.test(player) || score === null || hr === null || long === null) return json({ error: 'bad entry' }, 400);
    if (!/^[A-Z0-9]{2,3}$/.test(tag)) return json({ error: 'initials', message: 'Use 2 or 3 letters or numbers.' }, 400);
    if (BLOCKED.indexOf(tag) >= 0) return json({ error: 'initials', message: 'Pick different initials.' }, 400);
    if (score <= 0) return json({ error: 'bad entry' }, 400);

    const data = (await store.get()) || {}, list = data[b.board] || [];
    const mine = (e) => e.tag === tag && e.player === player;
    const old = list.filter(mine)[0];
    let improved = false;
    if (!old || score > old.score) {
      improved = true;
      const next = list.filter((e) => !mine(e));
      next.push({ tag, player, score, hr, long, t: Date.now() });
      next.sort((x, y) => y.score - x.score || x.t - y.t);
      data[b.board] = next.slice(0, KEEP);
      await store.set(data);
    }
    const now = data[b.board] || list, at = now.findIndex(mine);
    return json({ ok: true, improved, rank: at < 0 ? null : at + 1, best: at < 0 ? null : now[at].score, top: top(now) });
  } catch (e) {
    return json({ error: 'server' }, 500);
  }
}
