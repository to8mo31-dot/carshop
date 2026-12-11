/* =============================================================================
   まちかどカーショップ物語  オンライン機能 API（Cloudflare Pages Functions + D1）
   置き場所：site/functions/api/[[path]].js   ／  D1 のバインド名：DB
   ここには秘密の値を一切書かないこと（鍵などが必要になったら環境変数へ）。

   POST /api/register              → プレイヤー登録。{ playerId, token } を返す（token はこの時だけ）
   POST /api/shop                  → 自分の店舗データを送信（要認証）
   GET  /api/rankings?region=xxx   → ランキング（region 省略で全国）
   GET  /api/shop/<id>             → 店舗データ（視察用）
   POST /api/like                  → いいね（要認証・1日1回）
   POST /api/report                → 通報（要認証・同じ店へは1人1回）
   認証：ヘッダー  Authorization: Bearer <playerId>.<token>
============================================================================= */

const REGIONS = ["hokkaido", "tohoku", "kitakanto", "kanto", "chubu", "kansai", "chugoku", "shikoku", "kyushu"];
const MAX_BODY_BYTES = 64 * 1024;          // 店舗データの最大サイズ
const MAX_RANK_ROWS = 300;                 // ランキングで返す最大件数
const MAX_SCORE = 9999999;
const MAX_SCORE_PER_DAY = 1000;            // ゲーム内1日あたりのスコア上限（ゆるめ。不正が目立つなら下げる）
const AUTO_HIDE_REPORTS = 5;               // この人数から通報されたら自動で非表示
const LIMITS = {                           // [回数, 秒]
    register: [5, 3600],                   // 同じIPから1時間に5人まで
    upload: [30, 3600],                    // 1人1時間に30回まで
    uploadGap: [1, 60],                    // 送信は60秒に1回まで
    read: [240, 600],                      // 閲覧は1IPあたり10分に240回まで
    report: [10, 86400],                   // 通報は1人1日10件まで
    like: [5, 86400]                       // いいねは1人1日5回まで（ゲーム側は1日1回）
};
/* NGワード（店名に含まれていたら受け付けない）。ひらがな・カタカナ・全角半角・大小文字の違いは自動で吸収 */
const NG_WORDS = ["しね", "ころす", "ちんこ", "まんこ", "せっくす", "fuck", "shit", "sex", "porn"];

/* ---------------- 共通 ---------------- */
const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
});
const fail = (status, error) => json({ ok: false, error }, status);
const now = () => Math.floor(Date.now() / 1000);
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const dayKey = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);   // 日本時間の日付

async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function randomHex(bytes) {
    const a = new Uint8Array(bytes);
    crypto.getRandomValues(a);
    return [...a].map(b => b.toString(16).padStart(2, "0")).join("");
}
function sameText(a, b) {   // 比較時間で中身を推測されないよう、常に全文字を比べる
    if (a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
}

/* 回数制限。上限を超えたら false */
async function allow(env, key, [max, windowSec]) {
    const t = now();
    const row = await env.DB.prepare("SELECT window_start, count FROM rate_limits WHERE key = ?").bind(key).first();
    if (!row || t - row.window_start >= windowSec) {
        await env.DB.prepare("INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET window_start = excluded.window_start, count = 1").bind(key, t).run();
        return true;
    }
    if (row.count >= max) return false;
    await env.DB.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").bind(key).run();
    return true;
}
async function ipKey(request) {
    return (await sha256("ip:" + (request.headers.get("CF-Connecting-IP") || "unknown"))).slice(0, 32);   // IPそのものは保存しない
}

async function readJson(request) {
    const len = Number(request.headers.get("Content-Length") || 0);
    if (len > MAX_BODY_BYTES) return null;
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return null;
    try { return JSON.parse(text); } catch (e) { return null; }
}

async function auth(request, env) {
    const m = (request.headers.get("Authorization") || "").match(/^Bearer ([A-Za-z0-9_-]{1,40})\.([0-9a-f]{64})$/);
    if (!m) return null;
    const row = await env.DB.prepare("SELECT id, token_hash, banned FROM players WHERE id = ?").bind(m[1]).first();
    if (!row || row.banned) return null;
    return sameText(await sha256(m[2]), row.token_hash) ? row.id : null;
}

/* ---------------- 店名・店舗データの検査 ---------------- */
function normalizeForNg(s) {
    return s.normalize("NFKC").toLowerCase()
        .replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))   // カタカナ→ひらがな
        .replace(/[\s\p{P}\p{S}ー〜]/gu, "");
}
function cleanShopName(v) {
    if (typeof v !== "string") return null;
    const s = v.normalize("NFKC").replace(/[<>&"'`\\\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
    if (!s || [...s].length > 16) return null;
    const n = normalizeForNg(s);
    if (NG_WORDS.some(w => n.includes(normalizeForNg(w)))) return null;
    return s;
}
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const isIdLike = v => typeof v === "string" && ID_RE.test(v);
const isSmallInt = v => isInt(v, -99999, 99999);
/* 形と範囲だけを検査（既知の車種・施設かどうかは、読み込む側のゲームが改めて検査する） */
function checkSnapshot(s) {
    if (!s || typeof s !== "object" || Array.isArray(s)) return "形式が正しくありません";
    const name = cleanShopName(s.name);
    if (!name) return "店名が使えません（16文字以内・使えない言葉を含まない）";
    if (!REGIONS.includes(s.region)) return "出店エリアが正しくありません";
    if (!isInt(s.stage, 1, 4)) return "段階が正しくありません";
    if (!isInt(s.score, 0, MAX_SCORE)) return "スコアが正しくありません";
    if (!isInt(s.gameDay, 1, 400000)) return "日数が正しくありません";
    if (s.score > 500 + s.gameDay * MAX_SCORE_PER_DAY) return "スコアが日数に対して大きすぎます";
    for (const k of ["theme", "sp"]) if (s[k] !== undefined && !isIdLike(s[k])) return "データが正しくありません";
    if (!isInt(s.beauty, 0, 9999) || !isInt(s.staff, 0, 4)) return "データが正しくありません";
    const u = s.uni;
    if (!u || typeof u !== "object" || !isIdLike(u.style) || !/^#[0-9a-fA-F]{6}$/.test(u.color || "")) return "制服データが正しくありません";
    const arr = (v, max, rowOk) => Array.isArray(v) && v.length <= max && v.every(rowOk);
    if (!arr(s.fac, 30, isIdLike) || !arr(s.parcels, 20, isIdLike)) return "施設データが正しくありません";
    if (!arr(s.items, 260, a => Array.isArray(a) && a.length === 7 && isIdLike(a[0]) && a.slice(1, 6).every(isSmallInt) && (a[6] === null || isSmallInt(a[6])))) return "配置データが正しくありません";
    if (!arr(s.tiles, 200, a => Array.isArray(a) && a.length === 5 && isSmallInt(a[0]) && isIdLike(a[1]) && isSmallInt(a[2]) && isSmallInt(a[3]) && isIdLike(a[4]))) return "区画データが正しくありません";
    if (!arr(s.cars, 40, a => Array.isArray(a) && a.length === 5 && isSmallInt(a[0]) && isIdLike(a[1]) && a.slice(2).every(isSmallInt))) return "展示車データが正しくありません";
    return null;
}

/* ---------------- 各API ---------------- */
async function register(request, env) {
    if (!await allow(env, "reg:" + await ipKey(request), LIMITS.register)) return fail(429, "しばらく時間をおいてください");
    const playerId = "p" + randomHex(8);
    const token = randomHex(32);
    await env.DB.prepare("INSERT INTO players (id, token_hash, created_at, banned) VALUES (?, ?, ?, 0)").bind(playerId, await sha256(token), now()).run();
    return json({ ok: true, playerId, token });
}

async function uploadShop(request, env) {
    const pid = await auth(request, env);
    if (!pid) return fail(401, "認証できませんでした");
    if (!await allow(env, "upgap:" + pid, LIMITS.uploadGap)) return fail(429, "送信は1分に1回までです");
    if (!await allow(env, "up:" + pid, LIMITS.upload)) return fail(429, "送信回数が多すぎます");
    const s = await readJson(request);
    const err = checkSnapshot(s);
    if (err) return fail(400, err);
    const name = cleanShopName(s.name);
    const snapshot = JSON.stringify({
        v: 1, name, region: s.region, stage: s.stage, theme: s.theme, uni: { style: s.uni.style, color: s.uni.color }, sp: s.sp,
        beauty: s.beauty, staff: s.staff, fac: s.fac, parcels: s.parcels, items: s.items, tiles: s.tiles, cars: s.cars
    });
    await env.DB.prepare(`INSERT INTO shops (player_id, name, region, stage, score, likes, game_day, snapshot, hidden, updated_at)
        VALUES (?, ?, ?, ?, ?, 0, ?, ?, 0, ?)
        ON CONFLICT(player_id) DO UPDATE SET name = excluded.name, region = excluded.region, stage = excluded.stage, score = excluded.score,
            game_day = excluded.game_day, snapshot = excluded.snapshot, updated_at = excluded.updated_at`)
        .bind(pid, name, s.region, s.stage, s.score, s.gameDay, snapshot, now()).run();
    return json({ ok: true, shopId: pid });
}

async function rankings(request, env, url) {
    if (!await allow(env, "read:" + await ipKey(request), LIMITS.read)) return fail(429, "しばらく時間をおいてください");
    const region = url.searchParams.get("region");
    const sql = `SELECT s.player_id AS shopId, s.name AS shopName, s.region AS regionId, s.stage, s.score, s.likes
        FROM shops s JOIN players p ON p.id = s.player_id
        WHERE s.hidden = 0 AND p.banned = 0 ${REGIONS.includes(region) ? "AND s.region = ?" : ""}
        ORDER BY s.score DESC LIMIT ${MAX_RANK_ROWS}`;
    const stmt = REGIONS.includes(region) ? env.DB.prepare(sql).bind(region) : env.DB.prepare(sql);
    const { results } = await stmt.all();
    return json({ ok: true, rows: results || [] });
}

async function getShop(request, env, id) {
    if (!ID_RE.test(id)) return fail(400, "IDが正しくありません");
    if (!await allow(env, "read:" + await ipKey(request), LIMITS.read)) return fail(429, "しばらく時間をおいてください");
    const row = await env.DB.prepare(`SELECT s.snapshot, s.score, s.likes FROM shops s JOIN players p ON p.id = s.player_id
        WHERE s.player_id = ? AND s.hidden = 0 AND p.banned = 0`).bind(id).first();
    if (!row) return fail(404, "お店が見つかりません");
    let snap;
    try { snap = JSON.parse(row.snapshot); } catch (e) { return fail(500, "データが壊れています"); }
    return json({ ok: true, shop: { ...snap, id, score: row.score, likes: row.likes } });
}

async function like(request, env) {
    const pid = await auth(request, env);
    if (!pid) return fail(401, "認証できませんでした");
    const body = await readJson(request);
    const shopId = body && body.shopId;
    if (!isIdLike(shopId) || shopId === pid) return fail(400, "このお店にはいいねできません");
    if (!await allow(env, "like:" + pid, LIMITS.like)) return fail(429, "今日のいいねは上限です");
    const exists = await env.DB.prepare("SELECT 1 FROM shops WHERE player_id = ? AND hidden = 0").bind(shopId).first();
    if (!exists) return fail(404, "お店が見つかりません");
    const r = await env.DB.prepare("INSERT OR IGNORE INTO likes (shop_id, liker_id, day_key) VALUES (?, ?, ?)").bind(shopId, pid, dayKey()).run();
    if (r.meta && r.meta.changes) await env.DB.prepare("UPDATE shops SET likes = likes + 1 WHERE player_id = ?").bind(shopId).run();
    return json({ ok: true, counted: !!(r.meta && r.meta.changes) });
}

async function report(request, env) {
    const pid = await auth(request, env);
    if (!pid) return fail(401, "認証できませんでした");
    const body = await readJson(request);
    const shopId = body && body.shopId;
    const reason = body && typeof body.reason === "string" ? body.reason.replace(/[<>&"'`\\]/g, "").slice(0, 100) : "";
    if (!isIdLike(shopId) || shopId === pid) return fail(400, "通報できませんでした");
    if (!await allow(env, "rep:" + pid, LIMITS.report)) return fail(429, "今日の通報は上限です");
    await env.DB.prepare("INSERT OR IGNORE INTO reports (shop_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?)").bind(shopId, pid, reason || "未記入", now()).run();
    const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE shop_id = ?").bind(shopId).first();
    if (c && c.n >= AUTO_HIDE_REPORTS) await env.DB.prepare("UPDATE shops SET hidden = 1 WHERE player_id = ?").bind(shopId).run();
    return json({ ok: true });
}

/* ---------------- 振り分け ---------------- */
export async function onRequest(context) {
    const { request, env } = context;
    if (!env.DB) return fail(500, "データベースが接続されていません（バインド名 DB を確認）");
    const url = new URL(request.url);
    // 別のサイトからの書き込みは受け付けない（同じサイトからの通信のみ）
    if (request.method === "POST") {
        const origin = request.headers.get("Origin");
        if (origin && origin !== url.origin) return fail(403, "このサイト以外からは利用できません");
    }
    const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/+$/, "");
    try {
        if (request.method === "POST" && path === "register") return await register(request, env);
        if (request.method === "POST" && path === "shop") return await uploadShop(request, env);
        if (request.method === "GET" && path === "rankings") return await rankings(request, env, url);
        if (request.method === "GET" && path.startsWith("shop/")) return await getShop(request, env, path.slice(5));
        if (request.method === "POST" && path === "like") return await like(request, env);
        if (request.method === "POST" && path === "report") return await report(request, env);
        return fail(404, "Not found");
    } catch (e) {
        console.error(e);
        return fail(500, "サーバーでエラーが起きました");
    }
}
