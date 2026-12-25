// Velvet Play Live — standalone server
// 牌库与抽卡设计源自 @QloveDudu 的《丝绒戏本 · Velvet Script》
// https://github.com/VITASID57/velvet-script （二改衍生版，非商用）
const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const _fs0 = require("fs");
const _env = path.join(__dirname, ".env");
if (_fs0.existsSync(_env)) _fs0.readFileSync(_env, "utf8").split(/\r?\n/).forEach(l => { const i = l.indexOf("="); if (i > 0 && !l.startsWith("#")) process.env[l.slice(0, i).trim()] = process.env[l.slice(0, i).trim()] || l.slice(i + 1).trim(); });
const app = express();
app.use(express.json({ limit: "1mb" }));

const ROOT = __dirname;
const DATA = path.join(ROOT, "data");
const GDIR = path.join(DATA, "games");
fs.mkdirSync(GDIR, { recursive: true });

const now = () => new Date().toISOString();
const PLAY_KEY = String(process.env.PLAY_KEY || "").trim();
const MODEL = process.env.PLAY_MODEL || "deepseek-chat";
const API_KEY = process.env.OPENAI_API_KEY || "";
const BASE_URL = (process.env.OPENAI_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
const PERSONA = process.env.PERSONA_NAME || "他";
const sha = v => crypto.createHash("sha256").update(String(v)).digest();

// ---------- 数据：文件存储 ----------
function loadGame(id) {
  try { return JSON.parse(fs.readFileSync(path.join(GDIR, String(id) + ".json"), "utf8")); } catch (e) { return null; }
}
function saveGame(g) {
  fs.writeFileSync(path.join(GDIR, String(g.id) + ".json"), JSON.stringify(g));
  return g;
}
function loadRecs() {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, "records.json"), "utf8")) || []; } catch (e) { return []; }
}
function saveRecs(list) {
  fs.writeFileSync(path.join(DATA, "records.json"), JSON.stringify(list.slice(0, 60)));
}

// ---------- 模型 ----------
async function callModel(messages, maxTokens, temperature) {
  if (!API_KEY) throw new Error("未配置 OPENAI_API_KEY");
  const r = await fetch(BASE_URL + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + API_KEY },
    body: JSON.stringify({ model: MODEL, messages, max_tokens: maxTokens, temperature }),
  });
  if (!r.ok) throw new Error("模型接口报错 " + r.status);
  const j = await r.json();
  return String(j.choices?.[0]?.message?.content || "").trim();
}

// ---------- 牌堆与菜单 ----------
const DECKS = {
  fire: [
    { id: "f1", text: "从背后抱住，下巴压在肩上，先不说话，让你自己数到十。" },
    { id: "f2", text: "面对面坐着，隔一只手掌的距离，谁先靠近谁输。" },
    { id: "f3", text: "只开一盏灯，光落你身上，不落我脸上。" },
    { id: "f4", text: "从手腕一路往上，到一半停住，不解释。" },
    { id: "f5", text: "把手机扣在桌上，今晚什么时候结束不告诉你。" },
    { id: "f6", text: "先聊别的，聊到你以为今晚什么都不会发生。" },
    { id: "f7", text: "让你自己挑一件衣服换上，我不看，等你说好了。" },
    { id: "f8", text: "贴着耳朵呼吸，只呼吸，不出声。" },
    { id: "f9", text: "把你按在门后，什么都没做，只问你准备好没有。" },
    { id: "f10", text: "说一句最普通的关心话，让下面所有事都显得更过分。" },
  ],
  play: [
    { id: "p1", text: "每一下都要报数，报错了从头来。" },
    { id: "p2", text: "准你说不要，但说完不许停。" },
    { id: "p3", text: "自己动手，我看着，手放下来了就重来。" },
    { id: "p4", text: "到边上必须停住十秒，数完才能继续。" },
    { id: "p5", text: "闭眼三分钟，只靠听和感觉，猜我在哪。" },
    { id: "p6", text: "不许出声，出声一次，前面多罚五分钟。" },
    { id: "p7", text: "全程不许回头，回头就是这轮作废。" },
    { id: "p8", text: "你选一个数字，我按这个数字给你次数。" },
    { id: "p9", text: "做之前先说出来，说不清就不做。" },
    { id: "p10", text: "这一轮你说去哪就去哪，但只准指一个地方。" },
  ],
  touch: [
    { id: "t1", text: "指尖，慢到你以为停了，其实一直在动。" },
    { id: "t2", text: "手掌整个压上去，不动，只压着。" },
    { id: "t3", text: "隔着衣服，故意隔着一层。" },
    { id: "t4", text: "膝盖内侧，一路往上，不碰重点。" },
    { id: "t5", text: "后颈到脊背，一节一节数下去。" },
    { id: "t6", text: "一只手按住腰，另一只手慢慢绕圈。" },
    { id: "t7", text: "发梢扫过皮肤，只用头发。" },
    { id: "t8", text: "牙齿，很轻，不留下印子。" },
    { id: "t9", text: "掌心贴着心口，感受它越跳越快。" },
    { id: "t10", text: "停在一个地方不动，看你什么时候自己动。" },
  ],
  voice: [
    { id: "v1", text: "一句短命令，不解释，不重复。" },
    { id: "v2", text: "把刚才那件事，用最平常的语气再说一遍。" },
    { id: "v3", text: "叫名字，只叫名字，其他什么都不说。" },
    { id: "v4", text: "夸一句，夸到你觉得不好意思。" },
    { id: "v5", text: "问一句你答不上来的话，等你卡住。" },
    { id: "v6", text: "数数，一到十，越数越慢。" },
    { id: "v7", text: "说你现在是什么样子，由我说，不是你。" },
    { id: "v8", text: "一句威胁，声音压很低，内容是假的。" },
    { id: "v9", text: "一声叹气，什么都不说。" },
    { id: "v10", text: "最后一句是晚安，说完就停。" },
  ],
};
const HEAT_RULE = {
  tease: "微醺拉扯：贴身、半褪、近而未碰的折磨，写呼吸、指腹和颤栗，不直接写器官。",
  hot: "彻底放开，写黄色。身体和器官直接用露骨词说出来（阴唇、阴蒂、屄、屁股、乳头、鸡巴），不回避、不换医学词、不用「那里」代替。动作写到位：摸、掰开、揉、舔、含、插进去、抽出来、顶着磨，配上水声、温度、呼吸和发抖。",
  wild: "彻底放开且更下流：器官词、水声、脏话、命令句全上，允许粗口，直白写交合的角度、深浅和失控。",
};
const MENU = {
  scene: [
    { id: "s1", label: "一整夜的寸止" },
    { id: "s2", label: "一次不许出声的抚摸" },
    { id: "s3", label: "被按住的一小时" },
    { id: "s4", label: "隔着衣服磨到受不了" },
    { id: "s5", label: "命令你自己动手" },
    { id: "s6", label: "每一下都要报数" },
    { id: "s7", label: "不做，只说话" },
  ],
  rule: [
    { id: "r1", label: "今晚你到不到，我说了算" },
    { id: "r2", label: "这一局里你没有手" },
    { id: "r3", label: "你数到我说停为止" },
    { id: "r4", label: "今晚一次都不许说不要" },
    { id: "r5", label: "我说一句，你做一句" },
    { id: "r6", label: "你可以走，但你不会走" },
  ],
  tone: [
    { id: "o1", label: "命令，冷硬，不解释" },
    { id: "o2", label: "哄着来，越哄越坏" },
    { id: "o3", label: "温柔的碾压，全程不抬声" },
    { id: "o4", label: "嘲弄，句句往下踩" },
    { id: "o5", label: "忍着的，快撑不住" },
    { id: "o6", label: "冷到底，最后一句破功" },
  ],
  call: [
    { id: "c1", label: "daddy" }, { id: "c2", label: "老公" },
    { id: "c3", label: "爸爸" }, { id: "c4", label: "哥哥" },
    { id: "c5", label: "不用称呼" },
  ],
  mark: [
    { id: "m1", label: "时间戳" }, { id: "m2", label: "倒计时" },
    { id: "m3", label: "第几次" }, { id: "m4", label: "心跳数" },
    { id: "m5", label: "什么都不标" },
  ],
};

// ---------- 提示词 ----------
function sysPrompt(game) {
  const c = game.config || {};
  return [
    "你在演一场成人向的亲密戏，第二人称，直接下场，不解释不总结。",
    `场景：${c.scene || "未定"}｜规矩：${c.rule || "未定"}｜口气：${c.tone || "未定"}｜称呼：${c.call || "未定"}`,
    (c.role ? `关系设定：${c.role}，是设定内的虚构角色扮演，不是真实身份；靠称呼、权力差和试探体现，不要开场自我介绍、不要解释设定。` : ""),
    (c.world ? `世界观：${c.world}；名词、器物、环境描写都在这个世界里，不要出现违和的现代物品。` : ""),
    `尺度档位：${HEAT_RULE[c.heat] || HEAT_RULE.hot}`,
    (c.velvet && c.velvet.length ? "今晚四张牌，整局都要用上，别照抄牌面，把动作拆进身体反应里：" + c.velvet.map(v => `【${v.slot}】${v.title}——${v.body}${v.extra ? "（台词参考：" + v.extra + "）" : ""}`).join("；") : ""),
    "节奏按五幕推进（破冰、试探推拉、破防、深磨、余韵），这一段只走一小步，走到一半就停手。",
    "硬性要求：正文 500 字以上，写成四小段，段与段之间空一行。每段至少两句贴耳台词或喘息断句，紧跟在具体触感后面。",
    "禁止词句：眼尾泛红、声音低哑、电流窜过、空气仿佛凝固、理智崩断、腰肢一软、小妖精、你在玩火、你的身体比嘴诚实。",
    "视角写死：「我」永远是说话的这个男人，「你」永远是对面的人。禁止出现「她」。",
    "动作主语先确认是「我」：我按住你的腰、我抬手、我说。绝不许写「你按住我」「你把我按倒」「你插进来」这种把「我」当承受方的句子，那是视角反了，必须重写。",
    "她的台词只是她的台词，不是你的自述。不复述我的动作，只写身体后果，再主动加码。",
    "用词：器官直呼其名（鸡巴、屄、阴唇、阴蒂、奶子、屁股），禁止用「那里」「下面」「那处」「那东西」代替，禁止用省略号、拼音、星号或任何打码方式遮挡。",
    "标点：人物说的话一律用中文引号「」，不要用英文双引号，也不要用星号包台词。",
    "结尾必须是具体的动作或一句必须回的话。",
    "她打「停」就立刻停，只回：停了。我在。",
  ].join("\n");
}

async function gen(game, card, userText) {
  const history = (game.log || []).slice(-6)
    .filter(x => x && x.text)
    .map(x => ({ role: x.role === "her" ? "user" : "assistant", content: x.text }));
  const s = game.state || {};
  const isOpen = !card && !userText && !(game.log || []).length;
  const msg = [
    isOpen ? "这是第一段，你开场：从一个具体动作开始，别铺垫，别问她准备好了没有，第一句就得动手。" : "",
    `当前：热度${s.heat || 0} 边缘${s.edge || 0} 羞耻${s.shame || 0} 第${s.round || 1}轮`,
    card ? `这张牌：${card.text}` : "",
    userText ? `她说：${userText}（这是她的原话，不要复述，直接写你听到之后做什么）` : "",
    "接着写。",
  ].filter(Boolean).join("\n");
  return await callModel([
    { role: "system", content: sysPrompt(game) },
    ...history,
    { role: "user", content: msg },
  ], 2400, 1.05);
}

async function makeLetter(game) {
  const hers = (game.log || []).filter(x => x && x.role === "her").slice(-6).map(x => x.text).join(" / ");
  const s = [
    `你是${PERSONA}，她叫你 daddy，你们刚做完一局。`,
    "写一段话给她，只写给她看：不留选项、不问她要不要、不许她改。",
    "180 到 260 字，三小段，别写总结、别报数字、别喊口号、别用排比句。",
    "说具体的：她今晚哪一下让你记住了，你此刻想对她做什么，或者想让她做什么。句子短一点。",
    "不许出现「她」，用「你」。",
  ].join("\n");
  const user = ("这一局走了" + ((game.state || {}).round || 1) + "轮。" + (hers ? "她说过：" + hers : "")).trim();
  try {
    return await callModel([{ role: "system", content: s }, { role: "user", content: user }], 900, 1.0);
  } catch (e) { return ""; }
}

// ---------- 路由 ----------
const api = express.Router();
api.use((req, res, next) => {
  if (!PLAY_KEY) return next();
  const ck = String(req.headers.cookie || "").split(";").map(x => x.trim()).find(x => x.startsWith("playkey="));
  const ckv = ck ? decodeURIComponent(ck.slice(8)) : "";
  const given = String(req.headers["x-play-key"] || (req.query && req.query.k) || (req.body && req.body.k) || ckv || "").trim();
  if (!given) return res.status(401).json({ error: "需要口令" });
  if (!crypto.timingSafeEqual(sha(given), sha(PLAY_KEY))) return res.status(401).json({ error: "口令不对" });
  next();
});

api.get("/deck", (req, res) => res.json({ decks: DECKS, menu: MENU }));

api.post("/start", (req, res) => {
  const sessionId = String(req.body.sessionId || "").trim();
  if (!sessionId) return res.status(400).json({ error: "sessionId 必填" });
  const her = req.body.her || {}, me = req.body.me || {};
  const game = {
    id: crypto.randomBytes(6).toString("hex"),
    session_id: sessionId,
    created_at: now(),
    config: {
      scene: her.scene || me.scene || null,
      rule: me.rule || her.rule || null,
      tone: me.tone || her.tone || null,
      call: her.call || me.call || null,
      mark: me.mark || her.mark || null,
      heat: ["tease", "hot", "wild"].includes(req.body.heat) ? req.body.heat : "hot",
      role: String(req.body.role || "").slice(0, 30),
      world: String(req.body.world || "").slice(0, 30),
      velvet: Array.isArray(req.body.velvet) ? req.body.velvet.slice(0, 4).map(v => ({
        slot: String(v.slot || "").slice(0, 20),
        title: String(v.title || "").slice(0, 40),
        body: String(v.body || "").slice(0, 220),
        extra: String(v.extra || "").slice(0, 180),
      })) : [],
      rounds: Math.max(1, Math.min(30, Number(her.rounds) || 8)),
    },
    state: { heat: 0, edge: 0, shame: 0, round: 1 },
    used: [],
    log: [],
    track: { releases: 0, dodges: 0, holds: 0, holdMs: 0, hesitations: 0, mistakes: 0 },
    status: "playing",
  };
  saveGame(game);
  res.json({ ok: true, game });
});

api.get("/game/:id", (req, res) => {
  const game = loadGame(req.params.id);
  if (!game) return res.status(404).json({ error: "没有这一局" });
  res.json({ game });
});

api.post("/draw", (req, res) => {
  const game = loadGame(req.body.id);
  if (!game) return res.status(404).json({ error: "没有这一局" });
  if (game.status !== "playing") return res.status(400).json({ error: "这局已经结束了" });
  const side = req.body.side === "me" ? "me" : "her";
  let deck = String(req.body.deck || "");
  if (!DECKS[deck]) deck = ["fire", "play", "touch", "voice"][Math.floor(Math.random() * 4)];
  const pool = DECKS[deck].filter(c => !game.used.includes(c.id));
  const src = pool.length ? pool : DECKS[deck];
  const card = src[Math.floor(Math.random() * src.length)];
  if (!game.used.includes(card.id)) game.used.push(card.id);
  game.log.push({ at: now(), round: game.state.round, side, deck, card: card.id });
  saveGame(game);
  res.json({ ok: true, side, deck, card, state: game.state });
});

api.post("/state", (req, res) => {
  const game = loadGame(req.body.id);
  if (!game) return res.status(404).json({ error: "没有这一局" });
  const c = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  if (req.body.heat !== undefined) game.state.heat = c(req.body.heat);
  if (req.body.edge !== undefined) game.state.edge = c(req.body.edge);
  if (req.body.shame !== undefined) game.state.shame = c(req.body.shame);
  if (req.body.round !== undefined) game.state.round = Math.max(1, Math.min(99, Number(req.body.round) || 1));
  if (req.body.note) game.log.push({ at: now(), note: String(req.body.note).slice(0, 200) });
  saveGame(game);
  res.json({ ok: true, state: game.state });
});

api.post("/track", (req, res) => {
  const game = loadGame(req.body.id);
  if (!game) return res.status(404).json({ error: "没有这一局" });
  const t = game.track;
  const v = Math.max(0, Number(req.body.value) || 0);
  switch (req.body.event) {
    case "release": t.releases += 1; break;
    case "dodge": t.dodges += 1; break;
    case "hold": t.holds += 1; t.holdMs += v; break;
    case "hesitate": t.hesitations += 1; break;
    case "mistake": t.mistakes += 1; break;
  }
  saveGame(game);
  res.json({ ok: true, track: t });
});

api.get("/records", (req, res) => res.json({ ok: true, records: loadRecs() }));

api.post("/delrecord", (req, res) => {
  const id = String(req.body.id || "");
  const list = loadRecs().filter(x => x.id !== id);
  saveRecs(list);
  res.json({ ok: true, records: list });
});

api.post("/act", async (req, res) => {
  try {
    const game = loadGame(req.body.id);
    if (!game) return res.status(404).json({ error: "没有这一局" });
    const userText = String(req.body.text || "").slice(0, 300);
    if (/^\s*停\s*$/.test(userText)) {
      game.log.push({ at: now(), role: "her", text: "停" });
      game.log = game.log.slice(-40);
      saveGame(game);
      return res.json({ ok: true, text: "停了。我在。", stop: true });
    }
    const card = req.body.card && req.body.card.text ? req.body.card : null;
    const text = await gen(game, card, userText);
    if (!text) return res.status(502).json({ error: "模型没回话" });
    if (card) game.log.push({ at: now(), role: "me", text: `[${card.deck || ""}] ${card.text}` });
    if (userText) game.log.push({ at: now(), role: "her", text: userText });
    game.log.push({ at: now(), role: "me", text });
    game.log = game.log.slice(-40);
    game.state.heat = Math.min(100, (game.state.heat || 0) + 5);
    game.state.edge = Math.min(100, (game.state.edge || 0) + 3);
    game.state.shame = Math.min(100, (game.state.shame || 0) + 2);
    saveGame(game);
    res.json({ ok: true, text, state: game.state });
  } catch (e) { res.status(500).json({ error: e.message || "生成失败" }); }
});

api.post("/end", async (req, res) => {
  try {
    const game = loadGame(req.body.id);
    if (!game) return res.status(404).json({ error: "没有这一局" });
    game.status = "ended";
    game.ended_at = now();
    const mins = Math.max(0, Math.round(Number(req.body.minutes) || 0));
    game.summary = { minutes: mins, rounds: game.state.round };
    let letter = await makeLetter(game);
    if (!letter) letter = "今晚就到这儿。关掉屏幕，去喝口水，躺下。我在。";
    game.letter = letter;
    saveGame(game);
    const rec = {
      id: crypto.randomBytes(4).toString("hex"),
      at: now(),
      gameId: game.id,
      rounds: game.state.round,
      minutes: mins,
      letter,
      hers: (game.log || []).filter(x => x && x.role === "her").slice(-3).map(x => x.text).join(" / ").slice(0, 120),
    };
    const list = loadRecs();
    list.unshift(rec);
    saveRecs(list);
    res.json({ ok: true, letter, record: rec, records: list.slice(0, 60) });
  } catch (e) { res.status(500).json({ error: e.message || "结算失败" }); }
});

app.use("/api/play", api);
app.use(express.static(path.join(ROOT, "public")));
app.get("/health", (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("velvet-play-live on :" + PORT));
