/// <reference path="./kino.d.ts" />
// Kinora para Kino · apiVersion 28 · por JuanDEVYT
// Docs: https://kinotvapp.github.io/kino-plugins/
// QuickJS: un solo archivo, sin import, sin fetch/Buffer/process.

const BASE = "https://kinora.com.co";
const DEFAULT_PROXY = "https://juan-kinora.juandiscordrpc.workers.dev";
const HLS = "application/vnd.apple.mpegurl";
const MP4 = "video/mp4";
const VERSION = "4.9.3";
// Status page: aquí se reporta el resultado de cada resolve.
const STATUS_URL = "https://status.juandrexter.workers.dev";
const STATUS_TOKEN = "status.token";
const STATUS_AT = "status.at";
const STATUS_FAIL_AT = "status.fail";
const STATUS_FAIL_MS = 10 * 60000;
const STATUS_TOKEN_RE = /^st_[0-9a-f]{48}$/;
let trace = null;
const CREDENTIAL_KEY = "credential";
const JR_DEFAULT = "https://juanresolve.juandiscordrpc.workers.dev";
const JR_DONATE = "https://ko-fi.com/JuandreXter#checkoutModal";
const JR_TOKEN = "jr.token";
const JR_META = "jr.meta";
const JR_INDEX = "jr.index";
const JR_PART = "jr.part.";
const JR_PACK = "gz1";
const JR_SEARCH = "jr.search";
const JR_TOP = "jr.top";
const JR_VAULT_CACHE = "jr.vault.token";
const JR_VAULT_AT = "jr.vault.at";
const JR_VAULT_ERR = "jr.vault.err";
const JR_VAULT_TTL = 3600000;
const JR_TOKEN_RE = /^jr_[0-9a-f]{64}$/;
const JR_WORKER_RE = /^[0-9a-f]{64}$/;
const VAULT = "https://secrets.kinoverse.app";
const VAULT_REPO = "juanresolve/kino-plugin-kinora";
const VAULT_PLUGIN = "kinora";
const SCRIM = "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/scrim.png";
const RANK_ART = [
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank1.png", w: 69 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank2.png", w: 112 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank3.png", w: 110 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank4.png", w: 132 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank5.png", w: 117 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank6.png", w: 115 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank7.png", w: 109 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank8.png", w: 117 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank9.png", w: 114 },
  { url: "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/rank10.png", w: 201 }
];
const LOGO_DATA = "https://cdn.jsdelivr.net/gh/JuanResolve/kino-plugin-kinora@main/img/logo.png";

// Línea para el reporte de estado: sin tokens ni parámetros de URL firmados.
function tracePush(message) {
  if (!trace || trace.length >= 100) return;
  let line = String(message).replace(/(jr_|st_)[0-9a-f]{16,}/gi, "$1***");
  line = line.replace(/(https?:\/\/[^\s?#|]+)\?[^\s|]*/gi, "$1?***");
  trace.push(line.slice(0, 300));
}

// Logs sin valores secretos (nunca la cookie ni el token del HLS).
function note(message) {
  tracePush(message);
  try { kino.log("[kinora] " + message); } catch (e) { /* sin registro */ }
}

try {
  kino.log("v" + VERSION + " - Creado por JuandreXter");
} catch (e) {
  /* el kit puede cargar sin kino.log */
}


const GENRES = {
  12: "Aventura", 14: "Fantasía", 16: "Animación", 18: "Drama", 27: "Terror",
  28: "Acción", 35: "Comedia", 36: "Historia", 37: "Western", 53: "Thriller",
  80: "Crimen", 99: "Documental", 878: "Ciencia ficción", 9648: "Misterio",
  10402: "Música", 10749: "Romance", 10751: "Familia", 10752: "Guerra",
  10759: "Acción y aventura", 10762: "Infantil", 10763: "Noticias",
  10764: "Reality", 10765: "Ciencia ficción y fantasía", 10766: "Soap",
  10767: "Talk show", 10768: "Guerra y política"
};

const FLAGS = {
  "es-MX": ["🇲🇽", "Latino"], "es-ES": ["🇪🇸", "Castellano"], "es": ["🇪🇸", "Español"],
  "en": ["🇺🇸", "Inglés"], "en-US": ["🇺🇸", "Inglés"], "en-GB": ["🇬🇧", "Inglés"],
  "fr": ["🇫🇷", "Francés"], "de": ["🇩🇪", "Alemán"], "it": ["🇮🇹", "Italiano"],
  "pt-BR": ["🇧🇷", "Portugués"], "pt-PT": ["🇵🇹", "Portugués"], "pt": ["🇵🇹", "Portugués"],
  "ja": ["🇯🇵", "Japonés"], "ko": ["🇰🇷", "Coreano"], "zh": ["🇨🇳", "Chino"]
};

function langInfo(code) {
  const found = FLAGS[code];
  if (found) return { flag: found[0], name: found[1] };
  const short = String(code || "").slice(0, 2);
  const other = FLAGS[short];
  return other ? { flag: other[0], name: other[1] } : { flag: "🌐", name: String(code || "Audio") };
}

// Idiomas que se prueban al reproducir, en orden, hasta encontrar fuente.
const LANG_ORDER = ["es-MX", "es-ES", "en", "es", "pt-BR", "pt-PT", "fr", "it", "de"];

function langQueue(preferred) {
  const out = [];
  const add = (value) => {
    const code = String(value || "").trim();
    if (code && out.indexOf(code) < 0) out.push(code);
  };
  add(preferred);
  for (let i = 0; i < LANG_ORDER.length; i += 1) add(LANG_ORDER[i]);
  return out.slice(0, 6);
}

function todayUtc() {
  const d = new Date();
  const y = String(d.getUTCFullYear());
  const m = ("0" + (d.getUTCMonth() + 1)).slice(-2);
  const day = ("0" + d.getUTCDate()).slice(-2);
  return y + "-" + m + "-" + day;
}

// Kinora mezcla títulos con fecha de estreno futura en hero, filas, búsqueda y
// browse. Solo se ocultan los que tienen una fecha YYYY-MM-DD posterior a hoy;
// sin fecha (catálogo antiguo) se conservan.
function released(x) {
  const raw = x && (x.date || x.public_release_date);
  if (!raw) return true;
  const s = String(raw).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return true;
  return s <= todayUtc();
}

// kinora.com.co puede responder sin datos: el nombre del sitio como título y
// el logo como póster en cada entrada. Una entrada así no sirve para Inicio,
// búsqueda ni listados, y además no tiene copia en JuanResolve.
const STUB_TITLE = "kinora.com.co";
function hasMeta(x) {
  const title = String((x && x.title) || "").trim();
  if (!title) return false;
  return title.toLowerCase() !== STUB_TITLE;
}

async function api(path, params, timeoutMs) {
  const u = new URL(BASE + path);
  const keys = params ? Object.keys(params) : [];
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    const v = params[k];
    if (v !== undefined && v !== null && v !== "") u.searchParams.set(k, String(v));
  }
  const headers = {
    Accept: "application/json", Origin: BASE, Referer: BASE + "/",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Sec-Fetch-Dest": "empty", "Sec-Fetch-Mode": "cors", "Sec-Fetch-Site": "same-origin"
  };
  const limit = timeoutMs || 12000;
  const r = await kino.fetch(u.toString(), { headers: headers, timeoutMs: limit });
  if (!r.ok) note("api " + path + " -> http " + r.status);
  if (r.status === 429) throw kino.error("rate_limited", "Kinora está recibiendo muchas peticiones");
  if (r.status === 401 || r.status === 403) {
    // Kinora puede devolver la lista de idiomas disponibles junto al rechazo:
    // se conserva para saltar directo al idioma que sí tiene el título.
    let body = null;
    try { body = await r.json(); } catch (e) { body = null; }
    const noSource = body && (body.available_langs ||
      (body.error && String(body.error).indexOf("no_sources") >= 0));
    if (noSource) return body;
    throw kino.error("auth", "Kinora rechazó la sesión (" + r.status + ")");
  }
  if (!r.ok) throw kino.error("unavailable", "Kinora respondió " + r.status);
  return r.json();
}

function toItem(x, forcedMedia, compact, forcedLang) {
  const media = x.media || forcedMedia || (x.kind === "tv" ? "tv" : "movie");
  const kind = media === "tv" ? "series" : "movie";
  const lang = forcedLang || x.audioLang || "";
  const item = {
    id: String(x.id),
    ref: media + ":" + x.id + (lang ? "|lang=" + encodeURIComponent(lang) : ""),
    title: String(x.title || ""),
    kind: kind,
    year: x.year ? String(x.year) : undefined,
    poster: x.poster || undefined,
    backdrop: x.backdrop || undefined,
    overview: compact ? undefined : (x.overview || undefined),
    rating: typeof x.rating === "number" && x.rating > 0 ? x.rating : undefined,
    ids: { tmdb: Number(x.id) }
  };
  if (!compact) {
    const genres = [];
    const ids = x.genre_ids || [];
    for (let i = 0; i < ids.length && genres.length < 5; i += 1) {
      const g = GENRES[Number(ids[i])];
      if (g) genres.push(g);
    }
    if (genres.length) item.genres = genres;
    const badges = [];
    const audio = x.audio || [];
    if (audio.indexOf("dub") >= 0) badges.push("Doblado");
    else if (audio.indexOf("sub") >= 0) badges.push("Subtitulado");
    if (badges.length) item.badges = badges;
    if (x.adult) item.adult = true;
  }
  return item;
}

// ---- Búsqueda y ficha en el catálogo completo de JuanResolve ----
// Cada parte del catálogo trae `meta`: { "<tmdb>": [título, año, "s"|"m", póster, fondo] }.
// Así la búsqueda y la ficha salen del catálogo completo, no de Kinora.
function foldText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[áàäâã]/g, "a").replace(/[éèëê]/g, "e").replace(/[íìïî]/g, "i")
    .replace(/[óòöôõ]/g, "o").replace(/[úùüû]/g, "u").replace(/ñ/g, "n")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

// Las partes se guardan comprimidas (base64 gzip) para no llenar el
// almacenamiento del plugin. Las antiguas estaban en texto plano y se leen igual.
function jrPartText(n) {
  try {
    const raw = kino.storage.get(JR_PART + n);
    if (!raw) return null;
    const head = String(raw).charAt(0);
    if (head === "{" || head === "[") return raw;
    return kino.crypto.gunzip(raw, { inputEncoding: "base64" });
  } catch (e) {
    return null;
  }
}

function jrDoc(n) {
  try { return JSON.parse(jrPartText(n) || "null"); } catch (e) { return null; }
}

// El índice se lee una vez por sesión: antes se repetía por cada título.
let jrIndexMem = null;
function jrIndex() {
  if (jrIndexMem) return jrIndexMem;
  try {
    const raw = kino.storage.get(JR_INDEX);
    jrIndexMem = raw ? JSON.parse(raw) : {};
  } catch (e) { jrIndexMem = {}; }
  if (!jrIndexMem) jrIndexMem = {};
  return jrIndexMem;
}

let vaultTriedAt = 0;

function jrMetaRow(id) {
  if (!jrReady()) return null;
  try {
    const index = JSON.parse(kino.storage.get(JR_INDEX) || "{}");
    const part = index[String(id)];
    if (part === undefined) return null;
    const doc = jrDoc(part);
    const row = doc && doc.meta ? doc.meta[String(id)] : null;
    return Array.isArray(row) && row.length ? row : null;
  } catch (e) {
    return null;
  }
}

function jrItem(id, row) {
  const kind = row[2] === "s" ? "series" : "movie";
  const item = {
    id: String(id),
    ref: (kind === "series" ? "tv" : "movie") + ":" + String(id),
    title: String(row[0] || ""),
    kind: kind,
    ids: { tmdb: Number(id) }
  };
  if (row[1]) item.year = String(row[1]);
  if (row[3]) item.poster = String(row[3]);
  if (row[4]) item.backdrop = String(row[4]);
  return item;
}

// Índice compacto de búsqueda: una línea por título, "<tmdb>\t<s|m>\t<título plegado>".
// Se arma al terminar la descarga; search() lo lee entero. Si falta, recorre las partes.
function jrSearchLines() {
  try {
    const raw = kino.storage.get(JR_SEARCH);
    return typeof raw === "string" ? raw : "";
  } catch (e) {
    return "";
  }
}

function jrSearchLocal(q, type) {
  const meta = jrMeta();
  if (!meta || !meta.version || meta.done < meta.parts) return null;
  const tokens = foldText(q).split(" ").filter(function (t) { return t; });
  const needle = tokens.join(" ");
  let index = {};
  try { index = JSON.parse(kino.storage.get(JR_INDEX) || "{}"); } catch (e) { index = {}; }
  const docs = {};
  function rowOf(id) {
    const part = index[String(id)];
    if (part === undefined) return null;
    if (!docs[part]) docs[part] = jrDoc(part);
    const doc = docs[part];
    const row = doc && doc.meta ? doc.meta[String(id)] : null;
    return Array.isArray(row) && row.length ? row : null;
  }
  const found = [];
  function take(key, kind, hay) {
    if (type === "tv" && kind !== "series") return;
    if (type === "movie" && kind !== "movie") return;
    for (let i = 0; i < tokens.length; i += 1) {
      if (hay.indexOf(tokens[i]) < 0) return;
    }
    if (found.length >= 200) return;
    const score = hay === needle ? 0 : hay.indexOf(needle) === 0 ? 1 : 2;
    found.push({ score: score, id: String(key), at: found.length });
  }
  const lines = jrSearchLines();
  let hasMeta = false;
  if (lines) {
    const list = lines.split("\n");
    for (let i = 0; i < list.length && found.length < 200; i += 1) {
      const line = list[i];
      if (!line) continue;
      const cut = line.indexOf("\t");
      const cut2 = cut < 0 ? -1 : line.indexOf("\t", cut + 1);
      if (cut < 0 || cut2 < 0) continue;
      take(line.slice(0, cut), line.charAt(cut + 1) === "s" ? "series" : "movie", line.slice(cut2 + 1));
    }
    hasMeta = true;
  }
  const built = [];
  if (!hasMeta) {
    const total = Number(meta.parts) || 0;
    for (let n = 0; n < total; n += 1) {
      if (!docs[n]) docs[n] = jrDoc(n);
      const doc = docs[n];
      const map = doc && doc.meta;
      if (!map) continue;
      hasMeta = true;
      for (const key in map) {
        if (!Object.prototype.hasOwnProperty.call(map, key)) continue;
        const row = map[key];
        if (!Array.isArray(row) || !row[0]) continue;
        const hay = foldText(row[0]);
        built.push(key + "\t" + (row[2] === "s" ? "s" : "m") + "\t" + hay);
        take(key, row[2] === "s" ? "series" : "movie", hay);
      }
    }
    // Un catálogo descargado antes de este cambio no tiene índice: se arma en
    // esta única pasada y las próximas búsquedas ya lo leen.
    if (built.length) {
      try {
        kino.storage.set(JR_SEARCH, built.join("\n"));
        note("search jr index built lines=" + built.length);
      } catch (e2) {
        note("search jr index too big");
      }
    }
  }
  if (!hasMeta) return null;
  found.sort(function (a, b) { return a.score - b.score || a.at - b.at; });
  const items = [];
  for (let i = 0; i < found.length && items.length < 60; i += 1) {
    const row = rowOf(found[i].id);
    if (row) items.push(jrItem(found[i].id, row));
  }
  note("search jr index=" + (lines ? "yes" : "no") + " q=" + q + " tokens=" + tokens.length + " items=" + items.length);
  return { items: items };
}

export async function search(query) {
  if (isTvDevice(null)) {
    const q = String((query && query.q) || "").trim();
    if (!q) return { items: [] };
    const found = await LT.search(q);
    return { items: found.slice(0, 40) };
  }
  const type = query.type === "series" ? "tv" : query.type === "movie" ? "movie" : "all";
  note("search q=" + (query && query.q) + " type=" + type);
  const local = jrSearchLocal(query && query.q, type);
  if (local) return local;
  if (!jrReady() && jrToken()) {
    note("search jr catalog not ready -> blocked");
    return { items: [] };
  }
  note("search jr no metadata -> Kinora");
  const data = await api("/api/search", {
    q: query.q, type: type, audio: "all", batch: 1, cursor: query.cursor
  });
  const results = data.results || [];
  note("search raw results=" + results.length);
  const items = [];
  for (let i = 0; i < results.length; i += 1) {
    const keep = hasMeta(results[i]) && released(results[i]) && jrHasTitle(results[i].id);
    if (keep) items.push(toItem(results[i]));
  }
  // Sin títulos reales, la búsqueda de Kinora no aporta nada: mejor vacío que
  // una lista de "kinora.com.co".
  if (!items.length && results.length) note("search sin metadatos en el servidor");
  note("search filtered items=" + items.length);
  return { items: items, next: data.next_cursor || undefined };
}

// Kino pide la ficha de una película desde su página de título.
export async function details(ref) {
  const legacy = legacyRef(ref);
  if (legacy) return await LT.details(legacy);
  const parts = String(ref || "").split(":");
  if (parts.length < 2) return null;
  const id = String(parts[1] || "");
  const row = jrMetaRow(id);
  if (!row) { note("details id=" + id + " not in catalog"); return null; }
  const item = jrItem(id, row);
  return {
    title: item.title, poster: item.poster, backdrop: item.backdrop,
    year: item.year, ids: item.ids
  };
}

// Filas sacadas del catálogo completo: así el home también muestra títulos
// que no están en la lista corta de Kinora (por ejemplo, series nuevas).
let jrHomeMem = null;
let jrHomeVersion = "";

// Lista corta guardada al indexar el catálogo: [id, año, "s"|"m", título, póster].
// Leerla cuesta nada; recorrer las 43 partes tarda 17 s y deja Inicio vacío.
function jrTopRows() {
  const meta = jrMeta();
  const version = String(meta && meta.version || "");
  let saved = null;
  try { saved = JSON.parse(kino.storage.get(JR_TOP) || "null"); } catch (e) { saved = null; }
  if (!saved || String(saved.version || "") !== version || !Array.isArray(saved.rows)) return null;
  return saved.rows;
}

function jrTopEntry(row) {
  if (!Array.isArray(row) || !row[0] || !row[3]) return null;
  const id = String(row[0]);
  const kind = row[2] === "s" ? "series" : "movie";
  const item = {
    id: id, ref: (kind === "series" ? "tv" : "movie") + ":" + id,
    title: String(row[3]), kind: kind, ids: { tmdb: Number(id) }
  };
  if (row[1]) item.year = String(row[1]);
  if (row[4]) item.poster = String(row[4]);
  return item;
}

function jrHomeRows() {
  if (!jrReady()) return [];
  const meta = jrMeta();
  const version = String(meta && meta.version || "");
  if (jrHomeMem && jrHomeVersion === version) return jrHomeMem;
  const TOP = 20;
  const series = [];
  const movies = [];
  function split(rows) {
    for (let i = 0; i < rows.length; i += 1) {
      const item = jrTopEntry(rows[i]);
      if (!item) continue;
      if (item.kind === "series") { if (series.length < TOP) series.push(item); }
      else if (movies.length < TOP) movies.push(item);
      if (series.length >= TOP && movies.length >= TOP) return;
    }
  }
  const saved = jrTopRows();
  if (saved) {
    split(saved);
  } else {
    // Catálogo indexado por una versión anterior: no hay lista corta. Se
    // recorren las partes de la más nueva a la más vieja con un tope de 3 s,
    // se descartan los estrenos futuros y se guarda el resultado si se alcanzó
    // a mirar todo.
    const started = Date.now();
    const maxYear = new Date().getUTCFullYear();
    const seen = {};
    const all = [];
    const parts = Number(meta.parts) || 0;
    let full = true;
    for (let n = parts - 1; n >= 0; n -= 1) {
      if (Date.now() - started > 3000) { full = false; break; }
      const doc = jrDoc(n);
      const rows = doc && doc.meta ? doc.meta : {};
      for (const key in rows) {
        if (!Object.prototype.hasOwnProperty.call(rows, key)) continue;
        const row = rows[key];
        if (!Array.isArray(row) || !row[0]) continue;
        if (seen[key]) continue;
        seen[key] = true;
        const year = Number(String(row[1] || "").slice(0, 4)) || 0;
        if (year > maxYear) continue;
        all.push([key, year, row[2] === "s" ? "s" : "m", String(row[0]), String(row[3] || "")]);
      }
    }
    all.sort(function (a, b) { return b[1] - a[1] || Number(b[0]) - Number(a[0]); });
    split(all.slice(0, 400));
    if (full) {
      try { kino.storage.set(JR_TOP, JSON.stringify({ version: version, rows: all.slice(0, 200) })); } catch (e) { /* sin espacio */ }
    }
    note("jrHomeRows scan full=" + full + " ms=" + (Date.now() - started));
  }
  const out = [];
  if (series.length) out.push({ id: "jr_series", title: "Series", items: series, genre: "series" });
  if (movies.length) out.push({ id: "jr_movies", title: "Películas", items: movies, genre: "peliculas" });
  jrHomeMem = out;
  jrHomeVersion = version;
  note("jrHomeRows series=" + series.length + " movies=" + movies.length +
    " newest=" + (series[0] ? series[0].year : "-") + "/" + (movies[0] ? movies[0].year : "-"));
  return out;
}

export async function home() {
  note("home start");
  if (isTvDevice(null)) {
    try {
      const tvRows = await LT.home();
      return tvRows.slice(0, 16);
    } catch (e) {
      note("home tv error " + (e && e.code ? e.code : "unknown"));
      return [];
    }
  }
  const extra = jrHomeRows();
  const cached = await catalogRows();
  if (cached) {
    const rows = [];
    for (let i = 0; i < cached.length && rows.length < 20; i += 1) {
      const row = cached[i];
      const items = [];
      const list = row.items || [];
      for (let j = 0; j < list.length && items.length < 60; j += 1) {
        const entry = list[j];
        if (hasMeta(entry) && released(entry) && jrHasTitle(entry.id)) items.push(toItem(entry, undefined, false, entry.audioLang));
      }
      if (!items.length) continue;
      rows.push({
        id: String(row.id || "row-" + i), title: String(row.title || "Kinora"),
        items: items, ref: row.ref || undefined,
        genre: String(row.id) === "series" ? "series" : "peliculas"
      });
    }
    if (rows.length) return rows.concat(extra);
  }
  // Sin catálogo Kinora: el home sale del catálogo completo, no se queda vacío.
  if (extra.length) return extra;
  const data = await api("/api/home", { ui_lang: "es-MX" }, 9000);
  const rows = [];
  const hero = data.hero || [];
  if (hero.length) {
    const items = [];
    for (let i = 0; i < hero.length && items.length < 20; i += 1) {
      if (hasMeta(hero[i]) && released(hero[i]) && jrHasTitle(hero[i].id)) items.push(toItem(hero[i]));
    }
    if (items.length) rows.push({ id: "destacados", title: "Destacados", items: items, genre: "peliculas" });
  }
  const source = data.rows || [];
  for (let i = 0; i < source.length && rows.length < 20; i += 1) {
    const row = source[i];
    const tv = row.key === "tv";
    const media = tv ? "tv" : "movie";
    const items = [];
    const list = row.items || [];
    for (let j = 0; j < list.length && items.length < 60; j += 1) {
      if (hasMeta(list[j]) && released(list[j]) && jrHasTitle(list[j].id)) items.push(toItem(list[j], media));
    }
    if (!items.length) continue;
    rows.push({
      id: "row-" + String(row.key), title: String(row.title || "Kinora"),
      items: items, ref: "browse|" + media + "|" + String(row.key),
      genre: tv ? "series" : "peliculas"
    });
  }
  return rows;
}

export async function browse(ref, cursor) {
  note("browse ref=" + ref + " cursor=" + cursor);
  if (isTvDevice(null)) return await LT.browse(ref, cursor);
  const parts = String(ref || "").split("|");
  const media = parts[1] === "tv" ? "tv" : "movie";
  const category = parts[2] || "popular";
  const cached = await catalogRows();
  if (cached && !cursor) {
    for (let i = 0; i < cached.length; i += 1) {
      const row = cached[i];
      if (String(row.ref || "") !== String(ref || "")) continue;
      const items = [];
      const list = row.items || [];
      for (let j = 0; j < list.length; j += 1) {
        const entry = list[j];
        if (hasMeta(entry) && released(entry) && jrHasTitle(entry.id)) items.push(toItem(entry, media, false, entry.audioLang));
      }
      if (items.length) return { items: items };
    }
  }
  let data = null;
  try {
    data = await api("/api/browse", {
      media: media, category: category, batch: 1, cursor: cursor
    }, 9000);
  } catch (e) {
    note("browse api error " + (e && e.message ? e.message : ""));
  }
  const list = (data && data.items) || [];
  const items = [];
  for (let i = 0; i < list.length; i += 1) {
    if (hasMeta(list[i]) && released(list[i]) && jrHasTitle(list[i].id)) items.push(toItem(list[i], media));
  }
  if (!items.length && !cursor) {
    // Kinora no responde: el listado sale del catálogo de JuanResolve.
    let all = [];
    const saved = jrTopRows();
    if (saved) {
      for (let i = 0; i < saved.length; i += 1) {
        const it = jrTopEntry(saved[i]);
        if (it) all.push(it);
      }
    } else {
      const rows = jrHomeRows();
      for (let i = 0; i < rows.length; i += 1) all = all.concat(rows[i].items || []);
    }
    const want = media === "tv" ? "series" : "movie";
    const only = [];
    for (let i = 0; i < all.length && only.length < 60; i += 1) {
      if (all[i].kind === want) only.push(all[i]);
    }
    const out = only.length ? only : all.slice(0, 60);
    if (out.length) {
      note("browse fallback jr items=" + out.length);
      return { items: out };
    }
  }
  return { items: items, next: data && data.next_cursor || undefined };
}

// Episodios por respaldo (TMDB): se usa cuando el catálogo de JuanResolve no
// tiene el título o todavía no está listo.
async function ltEpisodes(id, row) {
  try {
    const info = row ? jrItem(id, row) : null;
    const out = await LT.episodes(Number(id) || 0, {
      k: "series", t: Number(id) || 0, ti: info ? info.title : "", ot: ""
    });
    if (out && out.series && !out.series.title) out.series.title = info ? info.title : "";
    if (out && Array.isArray(out.episodes) && out.episodes.length) {
      note("episodes alt id=" + id + " total=" + out.episodes.length);
      return out;
    }
  } catch (e) {
    note("episodes alt error " + (e && e.code ? e.code : "unknown"));
  }
  return { episodes: [] };
}

// Los episodios salen del catálogo completo de JuanResolve: solo los que tienen copia.
export async function episodes(ref) {
  note("episodes ref=" + ref);
  const legacy = legacyRef(ref);
  if (legacy) {
    const info = await LT.episodes(Number(legacy.t) || 0, legacy);
    if (info && info.series && !info.series.title) info.series.title = String(legacy.ti || "");
    return info;
  }
  const parts = String(ref || "").split(":");
  if (parts[0] !== "tv" || !parts[1]) {
    note("episodes invalid ref");
    return { episodes: [] };
  }
  const id = parts[1];
  const row = jrMetaRow(id);
  if (!jrReady()) {
    note("episodes catalog not ready id=" + id);
    return await ltEpisodes(id, row);
  }
  let list = null;
  try {
    const index = jrIndex();
    const part = index[String(id)];
    if (part !== undefined) {
      const doc = jrDoc(part);
      list = doc && doc.titles ? doc.titles[String(id)] : null;
    }
  } catch (e) { list = null; }
  if (!Array.isArray(list) || !list.length) {
    note("episodes id not available id=" + id);
    return await ltEpisodes(id, row);
  }
  const all = [];
  const seen = {};
  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    if (!entry || entry[3] == null || entry[4] == null) continue;
    const season = Number(entry[3]);
    const number = Number(entry[4]);
    if (!season || !number) continue;
    const key = season + "." + number;
    if (seen[key]) continue;
    seen[key] = true;
    all.push({ season: season, number: number, ref: "tv:" + id + ":" + season + ":" + number });
  }
  all.sort(function (a, b) { return a.season - b.season || a.number - b.number; });
  note("episodes jr id=" + id + " total=" + all.length);
  const info = row ? jrItem(id, row) : null;
  return {
    series: info ? {
      title: info.title, poster: info.poster, backdrop: info.backdrop,
      year: info.year, ids: info.ids
    } : undefined,
    episodes: all
  };
}

// Kino no expone crypto.subtle (Web Crypto): usa kino.crypto.hash, disponible en el runtime.
function sha256Hex(text) {
  try {
    return kino.crypto.hash("sha256", String(text));
  } catch (e) {
    note("sha256 error " + (e && e.code ? e.code : "unknown"));
    return null;
  }
}

function credential() {
  try {
    const value = kino.storage.get(CREDENTIAL_KEY);
    return typeof value === "string" && value ? value : "";
  } catch (e) {
    return "";
  }
}

// ---- JuanResolve ----

function jrBase() {
  let value = null;
  try { value = typeof kino.config.get === "function" ? kino.config.get("jrUrl") : null; } catch (e) { value = null; }
  const url = typeof value === "string" && value.indexOf("https://") === 0 ? value : JR_DEFAULT;
  return url.replace(/\/+$/, "");
}

function jrToken() {
  try {
    const value = kino.storage.get(JR_TOKEN);
    return typeof value === "string" && value ? value : "";
  } catch (e) {
    return "";
  }
}

// Busca el token dentro del secreto sin importar su forma: cadena suelta,
// objeto con cualquier nombre de campo, listas o un nivel anidado.
function jrVaultFind(value, depth) {
  if (depth > 3 || value === null || value === undefined) return "";
  if (typeof value === "string") {
    const text = value.trim();
    return JR_TOKEN_RE.test(text) ? text : "";
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = jrVaultFind(value[i], depth + 1);
      if (hit) return hit;
    }
    return "";
  }
  if (typeof value !== "object") return "";
  const preferred = ["jrToken", "jr_token", "juanresolve", "token", "accessToken", "access_token", "secret", "value", "key"];
  for (let i = 0; i < preferred.length; i += 1) {
    const key = preferred[i];
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      const hit = jrVaultFind(value[key], depth + 1);
      if (hit) return hit;
    }
  }
  const keys = Object.keys(value);
  for (let i = 0; i < keys.length; i += 1) {
    const hit = jrVaultFind(value[keys[i]], depth + 1);
    if (hit) return hit;
  }
  return "";
}

// Token del worker de Kinora dentro del mismo secreto (campo "kinora").
function jrVaultKinora(value, depth) {
  if (depth > 3 || value === null || value === undefined) return "";
  if (typeof value === "string") {
    const text = value.trim();
    return JR_WORKER_RE.test(text) ? text : "";
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = jrVaultKinora(value[i], depth + 1);
      if (hit) return hit;
    }
    return "";
  }
  if (typeof value !== "object") return "";
  const preferred = ["kinora", "kinoraToken", "kinora_token", "worker", "workerToken", "credential"];
  for (let i = 0; i < preferred.length; i += 1) {
    const key = preferred[i];
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      const hit = jrVaultKinora(value[key], depth + 1);
      if (hit) return hit;
    }
  }
  return "";
}

function jrSaveWorkerToken(value) {
  if (!JR_WORKER_RE.test(String(value || ""))) return false;
  try {
    kino.storage.set(CREDENTIAL_KEY, String(value));
    note("vault kinora token saved");
    return true;
  } catch (e) {
    return false;
  }
}

function jrVaultStoreError(code) {
  try { kino.storage.set(JR_VAULT_ERR, String(code || "unavailable")); } catch (e) { /* sin espacio */ }
}

function jrVaultLastError() {
  try {
    const code = kino.storage.get(JR_VAULT_ERR);
    return typeof code === "string" && code ? code : "unavailable";
  } catch (e) {
    return "unavailable";
  }
}

// Motivos visibles, sin nombres internos ni valores del secreto.
function jrVaultMessage(code) {
  if (code === "not_member") return "Tu cuenta no está en el grupo de KinoTV. Únete al grupo y vuelve a intentarlo.";
  if (code === "not_found" || code === "empty" || code === "no_secret" || code === "no_token") {
    return "Tu cuenta todavía no tiene acceso a JuanResolve. Pide un código de un solo uso al dev.";
  }
  if (code === "token_invalid" || code === "token_revoked" || code === "invalid_token" || code === "unauthorized" || code === "auth") {
    return "Tu acceso a JuanResolve ya no es válido. Pide un código de un solo uso al dev.";
  }
  if (code === "forbidden") return "No pudimos verificarte: únete al grupo de KinoTV y vuelve a intentarlo.";
  if (code === "permission_denied") return "Falta el permiso de identidad. Actívalo en Ajustes › Plugins.";
  if (code === "rate_limited") return "Demasiados intentos. Espera un momento.";
  if (code === "not_available" || code === "unavailable") return "No pudimos conectar con la activación. Inténtalo de nuevo.";
  return "No se pudo activar. Inténtalo de nuevo.";
}

// Lee el token de la bóveda oficial de Kino (secrets.kinoverse.app) con el
// flujo documentado: desafío -> atestación de Kino -> POST del secreto. Si la
// lectura directa falla, prueba kino.vault (apiVersion 28). Cachea ~1 h.
// El token de la status page viaja en el mismo secreto, como "statusToken".
function statusKeep(secret) {
  try {
    let data = secret;
    if (typeof data === "string") data = JSON.parse(data);
    const value = data && typeof data === "object" ? String(data.statusToken || "").trim() : "";
    if (STATUS_TOKEN_RE.test(value)) kino.storage.set(STATUS_TOKEN, value);
  } catch (e) { /* sin token: no se reporta */ }
}

// Para quien ya estaba activado: lee la bóveda al abrir la pantalla (como mucho cada 12 h).
async function statusSync() {
  await null;
  try {
    if (!jrToken() && !credential()) return;
    const at = Number(kino.storage.get(STATUS_AT)) || 0;
    if (Date.now() - at < 12 * 3600000) return;
    kino.storage.set(STATUS_AT, String(Date.now()));
    await jrVaultToken(true);
  } catch (e) {
    note("status sync error " + (e && e.code ? e.code : "unknown"));
  }
}

function jrVaultSave(token) {
  try {
    kino.storage.set(JR_VAULT_CACHE, token);
    kino.storage.set(JR_VAULT_AT, String(Date.now()));
    kino.storage.remove(JR_VAULT_ERR);
  } catch (e) {
    note("vault cache write error");
  }
}

async function jrVaultDirect() {
  note("vault direct challenge");
  const ch = await kino.fetch(VAULT + "/session/challenge", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: { json: {} },
    timeoutMs: 8000
  });
  note("vault direct challenge status=" + ch.status);
  if (ch.status === 429) throw { code: "rate_limited" };
  if (!ch.ok) throw { code: "http_" + ch.status };
  const chData = await ch.json();
  const challenge = chData && typeof chData.challenge === "string" ? chData.challenge : "";
  if (!challenge) throw { code: "unavailable" };
  if (!kino.identity || typeof kino.identity.telegram !== "function") throw { code: "not_available" };
  const who = await kino.identity.telegram({ challenge: challenge });
  if (!who || !who.id || !who.deviceKey || !who.signature) throw { code: "not_available" };
  const author = typeof who.author === "string" && who.author ? who.author : "";
  const codeHash = typeof who.codeHash === "string" ? who.codeHash : "";
  note("vault direct who id=" + String(who.id).slice(0, 8) + "… author=" + (author || "(sin firmar)") +
    " codeHash=" + (codeHash ? codeHash.slice(0, 16) + "…" : "none") +
    " gateToken=" + (who.token ? "yes" : "no"));
  const payload = {
    pluginId: VAULT_PLUGIN,
    challenge: challenge,
    id: who.id,
    deviceKey: who.deviceKey,
    signature: who.signature,
    author: author,
    codeHash: codeHash
  };
  if (who.token) payload.token = who.token;
  note("vault direct secret");
  const res = await kino.fetch(VAULT + "/secrets/" + VAULT_REPO, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: { json: payload },
    timeoutMs: 10000
  });
  note("vault direct secret status=" + res.status);
  if (res.status === 404) throw { code: "not_found" };
  if (res.status === 403) throw { code: "forbidden" };
  if (res.status === 429) throw { code: "rate_limited" };
  if (res.status === 503) throw { code: "unavailable" };
  if (!res.ok) throw { code: "http_" + res.status };
  const data = await res.json();
  const secret = data && data.secret !== undefined ? data.secret : data;
  let shape = secret === null || secret === undefined ? "null" : typeof secret;
  let keys = "";
  try {
    if (secret && typeof secret === "object") keys = Object.keys(secret).join(",");
  } catch (e) { keys = "?"; }
  statusKeep(secret);
  const token = jrVaultFind(secret, 0);
  const kinora = jrVaultKinora(secret, 0);
  note("vault direct secret type=" + shape + " keys=" + (keys || "none") +
    " token=" + (token ? "yes" : "no") + " len=" + token.length +
    " kinora=" + (kinora ? "yes" : "no"));
  return { token: token, kinora: kinora };
}

async function jrVaultToken(force) {
  if (!force) {
    try {
      const at = Number(kino.storage.get(JR_VAULT_AT)) || 0;
      const saved = kino.storage.get(JR_VAULT_CACHE);
      if (typeof saved === "string" && JR_TOKEN_RE.test(saved) && Date.now() - at < JR_VAULT_TTL) {
        note("vault cache hit age=" + Math.round((Date.now() - at) / 1000) + "s");
        return saved;
      }
      note("vault cache miss");
    } catch (e) {
      note("vault cache read error");
    }
  }
  note("vault start force=" + !!force + " vaultType=" + (typeof kino.vault));
  let reason = "";
  try {
    const got = await jrVaultDirect();
    const token = got && got.token ? got.token : "";
    if (got && got.kinora) jrSaveWorkerToken(got.kinora);
    if (token) {
      jrVaultSave(token);
      note("vault ok direct");
      return token;
    }
    reason = "empty";
  } catch (e) {
    reason = e && e.code ? e.code : "unavailable";
    note("vault direct error code=" + reason + " msg=" + (e && e.message ? e.message : ""));
  }
  // Solo se recurre a kino.vault si el fallo directo fue transitorio.
  const retryKv = !reason || reason === "unavailable" || reason === "not_available" || reason.indexOf("http_") === 0;
  if (retryKv && typeof kino.vault === "object" && kino.vault) {
    try {
      note("vault fallback get");
      const secret = await kino.vault.get();
      statusKeep(secret);
      const token = jrVaultFind(secret, 0);
      const kinora = jrVaultKinora(secret, 0);
      if (kinora) jrSaveWorkerToken(kinora);
      note("vault fallback token=" + (token ? "yes" : "no") + " kinora=" + (kinora ? "yes" : "no"));
      if (token) {
        jrVaultSave(token);
        note("vault ok fallback");
        return token;
      }
      if (!reason) reason = secret ? "empty" : "not_found";
    } catch (e) {
      const code = e && e.code ? e.code : "unavailable";
      note("vault fallback error code=" + code);
      if (!reason) reason = code;
    }
  }
  jrVaultStoreError(reason || "unavailable");
  note("vault failed reason=" + (reason || "unavailable"));
  return "";
}
// Verifica el token, trae el manifiesto y deja todo listo para descargar.
async function jrStart(token, options) {
  note("jrStart begin tokenLen=" + (token ? token.length : 0));
  if (!/^jr_[0-9a-f]{64}$/.test(token)) {
    note("jrStart invalid token format");
    throw { code: "no_token" };
  }
  if (!(options && options.skipVerify)) {
    note("jrStart verify token");
    const check = await jrApi("/v1/auth/verify", { method: "POST", token: token, timeoutMs: 6000 });
    note("jrStart verify result ok=" + (check && check.ok));
    if (!check || check.ok !== true) {
      note("jrStart verify failed");
      throw { code: "no_catalog" };
    }
  }
  note("jrStart fetch manifest");
  const manifest = await jrApi("/v1/catalog/manifest", { token: token, timeoutMs: 6000 });
  const parts = manifest && Array.isArray(manifest.parts) ? manifest.parts : [];
  const version = String(manifest && manifest.version || "");
  note("jrStart manifest version=" + version + " parts=" + parts.length + " totalBytes=" + (manifest && manifest.totalBytes));
  const prev = jrMeta();
  note("jrStart prev version=" + (prev && prev.version) + " prevDone=" + (prev && prev.done) + " prevParts=" + (prev && prev.parts));
  const sameVersion = !!(prev && prev.version && String(prev.version) === version && prev.pack === JR_PACK);
  const same = !!(sameVersion && prev.done >= prev.parts);
  kino.storage.set(JR_TOKEN, token);
  note("jrStart saved token sameVersion=" + sameVersion + " same=" + same);
  if (!sameVersion) {
    for (let i = 0; i < 200; i += 1) {
      try { kino.storage.remove(JR_PART + i); } catch (e) { break; }
    }
    try { kino.storage.remove(JR_INDEX); } catch (e) { /* nada */ }
    try { kino.storage.remove(JR_SEARCH); } catch (e) { /* nada */ }
    try { kino.storage.remove(JR_TOP); } catch (e) { /* nada */ }
    jrIndexMem = null;
    jrSaveMeta({
      version: version,
      totalBytes: Number(manifest && manifest.totalBytes) || 0,
      parts: parts.length,
      done: 0,
      bytes: 0,
      pack: JR_PACK,
      checkedBy: VERSION,
      checkedAt: Date.now(),
      hashes: parts.map(function (p) { return p.sha256; }),
      sizes: parts.map(function (p) { return p.bytes; })
    });
  } else {
    // Se guarda cuándo se comprobó: abrir el plugin no vuelve a preguntar.
    const fresh = jrMeta() || prev;
    if (fresh) { fresh.checkedAt = Date.now(); fresh.checkedBy = VERSION; jrSaveMeta(fresh); }
  }
  return { jrPhase: "auth", jrAuth: 0, jrSame: same, error: null };
}

function jrMeta() {
  try {
    const value = kino.storage.get(JR_META);
    return value ? JSON.parse(value) : null;
  } catch (e) {
    return null;
  }
}

function jrSaveMeta(meta) {
  try { kino.storage.set(JR_META, JSON.stringify(meta)); } catch (e) { /* sin espacio */ }
}

let jrReadyNote = "";
function jrReady() {
  const meta = jrMeta();
  const ready = !!(meta && meta.version && meta.done >= meta.parts);
  const line = "jrReady=" + ready + " version=" + (meta && meta.version) + " done=" + (meta && meta.done) + " parts=" + (meta && meta.parts) + " indexed=" + (meta && meta.indexed);
  if (line !== jrReadyNote) { jrReadyNote = line; note(line); }
  return ready;
}

// Con acceso pero sin catálogo completo: el home de Kinora se muestra y la
// descarga avanza mientras la pantalla está abierta.
function jrImporting() {
  return !!jrToken() && !jrReady();
}

function jrImportPct() {
  const meta = jrMeta();
  if (!meta || !meta.parts) return 0;
  const total = Number(meta.totalBytes) || 0;
  const done = Number(meta.bytes) || 0;
  const pct = total > 0 ? Math.floor((done / total) * 100) : Math.floor(((Number(meta.done) || 0) / meta.parts) * 100);
  return Math.max(0, Math.min(99, pct));
}

function jrImportToast() {
  return "Espera a que termine de descargar el catálogo (" + jrImportPct() + " %). La búsqueda se activa al terminar.";
}

// Indica si un título (por id TMDB) está en el catálogo de JuanResolve.
// Mientras el catálogo no esté listo, no se filtra (se conserva todo).
function jrHasTitle(id) {
  const ready = jrReady();
  if (!ready) return true;
  try {
    const index = jrIndex();
    // Índice perdido o vacío: no se filtra nada (antes el home quedaba vacío).
    if (!Object.keys(index).length) return true;
    return Object.prototype.hasOwnProperty.call(index, String(id));
  } catch (e) {
    return true;
  }
}

// Indica si un episodio concreto está en el catálogo de JuanResolve.
function jrHasEpisode(id, season, episode) {
  const ready = jrReady();
  if (!ready) {
    note("jrHasEpisode id=" + id + " s=" + season + " e=" + episode + " ready=false -> keep");
    return true;
  }
  try {
    const index = jrIndex();
    const part = index[String(id)];
    if (part === undefined) {
      note("jrHasEpisode id=" + id + " not in index");
      return Object.keys(index).length ? false : true;
    }
    const doc = jrDoc(part);
    const list = doc && doc.titles ? doc.titles[String(id)] : null;
    if (!Array.isArray(list) || !list.length) {
      note("jrHasEpisode id=" + id + " empty list");
      return false;
    }
    for (let i = 0; i < list.length; i += 1) {
      const entry = list[i];
      if (entry && String(entry[3]) === String(season) && String(entry[4]) === String(episode)) {
        note("jrHasEpisode id=" + id + " s=" + season + " e=" + episode + " found");
        return true;
      }
    }
    note("jrHasEpisode id=" + id + " s=" + season + " e=" + episode + " not found");
    return false;
  } catch (e) {
    note("jrHasEpisode id=" + id + " error code=" + (e && e.code ? e.code : "unknown"));
    return true;
  }
}

async function jrApi(path, options) {
  const opts = options || {};
  const headers = { Accept: "application/json" };
  if (opts.token) headers.Authorization = "Bearer " + opts.token;
  const init = { method: opts.method || "GET", headers: headers, timeoutMs: opts.timeoutMs || 8000 };
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = { json: opts.body };
  }
  const r = await kino.fetch(jrBase() + path, init);
  if (!r.ok) {
    let code = "http_" + r.status;
    try {
      const d = await r.json();
      if (d && d.code) code = d.code;
    } catch (e) { /* sin cuerpo */ }
    throw Object.assign(new Error(code), { code: code });
  }
  return await r.json();
}

// --- Subtítulos que trae el propio servidor ---
// El resolutor devuelve las pistas que el hoster publica (`out.subtitles`), y
// algunos HLS declaran sus WEBVTT en el manifiesto maestro. Se normalizan al
// formato de Kino y se unen con los de la ficha, sin repetir idioma y etiqueta.
const SUB_FILE = /\.(vtt|srt)(?:[?#]|$)/i;

function hlsAttrs(line) {
  const out = {};
  const s = String(line || "");
  const at = s.indexOf(":");
  if (at < 0) return out;
  const body = s.slice(at + 1);
  let i = 0;
  while (i < body.length) {
    while (i < body.length && (body.charAt(i) === "," || body.charAt(i) === " ")) i += 1;
    let key = "";
    while (i < body.length && body.charAt(i) !== "=") { key += body.charAt(i); i += 1; }
    if (i >= body.length) break;
    i += 1;
    let value = "";
    if (body.charAt(i) === '"') {
      i += 1;
      while (i < body.length && body.charAt(i) !== '"') { value += body.charAt(i); i += 1; }
      i += 1;
    } else {
      while (i < body.length && body.charAt(i) !== ",") { value += body.charAt(i); i += 1; }
    }
    key = key.trim().toUpperCase();
    if (key) out[key] = value.trim();
  }
  return out;
}

// Pistas WEBVTT que el manifiesto maestro declara y sirve como archivo suelto
// (una sola petición). Una lista de segmentos .m3u8 no se toca: bajar cientos
// de trozos no cabe en el tiempo de `resolve`.
function hlsSubs(text, baseUrl) {
  const out = [];
  const lines = String(text || "").split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (line.indexOf("#EXT-X-MEDIA:") !== 0) continue;
    const attrs = hlsAttrs(line);
    if (String(attrs.TYPE || "").toUpperCase() !== "SUBTITLES" || !attrs.URI) continue;
    let url = attrs.URI;
    try { url = new URL(attrs.URI, baseUrl).toString(); } catch (e) { continue; }
    if (!/^https:\/\//i.test(url) || !SUB_FILE.test(url)) continue;
    if (out.some(function (s) { return s.url === url; })) continue;
    out.push({
      lang: String(attrs.LANGUAGE || "und").trim().toLowerCase().slice(0, 20) || "und",
      url: url,
      format: /\.srt(?:[?#]|$)/i.test(url) ? "srt" : "vtt",
      label: String(attrs.NAME || "").trim().slice(0, 60) || undefined
    });
  }
  return out;
}

function providerSubs(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (let i = 0; i < list.length && out.length < 20; i += 1) {
    const s = list[i] || {};
    const url = String(s.url || s.file || "");
    if (!/^https:\/\//i.test(url) || !SUB_FILE.test(url)) continue;
    if (out.some(function (t) { return t.url === url; })) continue;
    const declared = String(s.format || "").toLowerCase();
    const format = declared === "srt" || declared === "vtt" ? declared : (/\.srt(?:[?#]|$)/i.test(url) ? "srt" : "vtt");
    const item = {
      lang: String(s.lang || s.language || "und").trim().toLowerCase().slice(0, 20) || "und",
      url: url,
      format: format
    };
    const label = String(s.label || "").trim();
    if (label) item.label = label.slice(0, 60);
    out.push(item);
  }
  return out;
}

function mergeSubs(first, second) {
  const out = [];
  const seen = {};
  const add = function (s) {
    if (!s || !s.url) return;
    const key = String(s.lang || "") + "|" + String(s.label || "");
    if (seen[key]) return;
    seen[key] = true;
    out.push(s);
  };
  for (let i = 0; i < first.length && out.length < 30; i += 1) add(first[i]);
  for (let i = 0; i < second.length && out.length < 30; i += 1) add(second[i]);
  return out;
}

// ---- Reporte de copias ----
// Una copia se identifica con un hash de su enlace de origen (sin query), así
// todos los dispositivos hablan de la misma copia. Los reportes y el código
// secreto los comprueba el Worker: aquí no hay ninguna lista ni contraseña.
const JR_PANEL = "jr.copies";
const JR_DEVICE = "jr.dev";
const JR_CODE = "jr.code";
const COPY_REASONS = [
  { value: "ads", label: "Anuncios" },
  { value: "wrong", label: "Copia incorrecta" },
  { value: "subs", label: "Subtítulos molestos" },
  { value: "audio", label: "Audio en otro idioma" },
  { value: "broken", label: "No carga o se corta" },
  { value: "other", label: "Otra" }
];

function fnv(text, seed) {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function hex8(n) {
  let s = (n >>> 0).toString(16);
  while (s.length < 8) s = "0" + s;
  return s;
}

function copyId(url) {
  const raw = String(url || "");
  const q = raw.indexOf("?");
  const clean = q < 0 ? raw : raw.slice(0, q);
  return hex8(fnv(clean, 2166136261)) + hex8(fnv(clean, 2654435761));
}

// Identificador del dispositivo: estable por instalación, sin datos personales.
function jrDevice() {
  let raw = "";
  try { raw = String(kino.storage.get(JR_DEVICE) || ""); } catch (e) { raw = ""; }
  if (!raw) {
    for (let i = 0; i < 20; i += 1) raw += Math.floor(Math.random() * 16).toString(16);
    try { kino.storage.set(JR_DEVICE, raw); } catch (e) { /* sin espacio */ }
  }
  return hex8(fnv(raw, 2166136261)) + hex8(fnv(raw, 2246822507));
}

function jrCode() {
  try {
    const value = kino.storage.get(JR_CODE);
    return typeof value === "string" ? value : "";
  } catch (e) {
    return "";
  }
}

async function copiesGet(ids, code) {
  const worker = proxyBase();
  const token = credential();
  if (!worker || !token) return null;
  let url = worker + "/copies?t=" + encodeURIComponent(token);
  if (ids && ids.length) url += "&c=" + ids.join(",");
  if (code) url += "&code=" + encodeURIComponent(code);
  try {
    const r = await kino.fetch(url, { timeoutMs: 2500, maxBytes: 8000 });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    note("copies get error " + (e && e.code ? e.code : "unknown"));
    return null;
  }
}

async function copiesReport(copy, reason) {
  const worker = proxyBase();
  const token = credential();
  if (!worker || !token || !/^[0-9a-f]{8,32}$/.test(copy)) return null;
  const body = { copy: copy, reason: reason, device: jrDevice() };
  const code = jrCode();
  if (code) body.code = code;
  try {
    const r = await kino.fetch(worker + "/copies/report?t=" + encodeURIComponent(token), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: { json: body },
      timeoutMs: 6000,
      maxBytes: 4000
    });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    note("copies report error " + (e && e.code ? e.code : "unknown"));
    return null;
  }
}

// El panel es una pestaña aportada: Kino le da un ref opaco, no el del
// título. Por eso las copias se guardan también por título.
function panelTitleKey(context) {
  if (!context) return "";
  const title = String(context.title || "").trim().toLowerCase();
  if (!title) return "";
  return [String(context.kind || ""), title, String(context.year || ""),
    String(context.season || ""), String(context.episode || "")].join("|");
}

function jrPanelStore(doc) {
  try { kino.storage.set(JR_PANEL, JSON.stringify(doc)); } catch (e) { /* sin espacio */ }
}

function jrPanelSave(ref, copies) {
  if (!ref || !copies || !copies.length) return;
  const slim = copies.slice(0, 12).map(function (c) { return { id: c.id, label: String(c.label || "") }; });
  let doc = null;
  try { doc = JSON.parse(kino.storage.get(JR_PANEL) || "null"); } catch (e) { doc = null; }
  if (!doc || doc.v !== 2 || !doc.map || typeof doc.map !== "object") doc = { v: 2, map: {} };
  doc.last = { ref: ref, at: Date.now(), copies: slim };
  const keys = Object.keys(doc.map);
  if (keys.length > 20) {
    keys.sort(function (a, b) { return Number(doc.map[a].at || 0) - Number(doc.map[b].at || 0); });
    for (let i = 0; i < keys.length - 20; i += 1) delete doc.map[keys[i]];
  }
  jrPanelStore(doc);
}

function jrPanelLoad(context) {
  let doc = null;
  try { doc = JSON.parse(kino.storage.get(JR_PANEL) || "null"); } catch (e) { return null; }
  if (!doc) return null;
  if (doc.v !== 2) {
    // Formato anterior: solo el último ref resuelto.
    return Array.isArray(doc.copies) && Date.now() - Number(doc.at || 0) < 12 * 3600 * 1000 ? doc.copies : null;
  }
  const key = panelTitleKey(context);
  const hit = key && doc.map ? doc.map[key] : null;
  if (hit && Array.isArray(hit.copies) && hit.copies.length &&
      Date.now() - Number(hit.at || 0) < 12 * 3600 * 1000) return hit.copies;
  const last = doc.last;
  if (!last || !Array.isArray(last.copies) || !last.copies.length) return null;
  const ref = baseRef(context && context.ref);
  // El mismo título: el ref coincide tal cual.
  if (ref && last.ref === ref) return last.copies;
  // Sin título conocido: sirve el último título resuelto solo si la posición
  // de reproducción cuadra con la hora en que se resolvió.
  const position = context && typeof context.positionMs === "number" ? context.positionMs : null;
  const drift = position === null ? 0 : Math.abs(Date.now() - (Number(last.at || 0) + position));
  if (position === null && Date.now() - Number(last.at || 0) > 12 * 3600 * 1000) return null;
  if (position !== null && drift > 15 * 60 * 1000) return null;
  if (key) {
    doc.map[key] = { at: Date.now(), copies: last.copies };
    jrPanelStore(doc);
  }
  return last.copies;
}

// Un ref JSON identifica un titulo del modo TV o del respaldo.
function legacyRef(ref) {
  const raw = typeof ref === "string" ? ref.trim() : "";
  if (!raw || raw.charAt(0) !== "{") return null;
  try {
    const o = JSON.parse(raw);
    return o && typeof o === "object" && !Array.isArray(o) ? o : null;
  } catch (e) {
    return null;
  }
}

// Espera en milisegundos con el reloj del runtime (sin temporizadores propios).
function waitMs(ms) {
  return new Promise(function (resolve) {
    try {
      Promise.resolve(kino.sleep(ms)).then(function () { resolve(); }, function () { resolve(); });
    } catch (e) { resolve(); }
  });
}

function isTvDevice(ctx) {
  if (ctx && ctx.device === "tv") return true;
  try { return kino.device === "tv"; } catch (e) { return false; }
}

// Modo TV y respaldo de reproduccion: catalogo por TMDB y cadena alternativa
// de servidores. Se usa en TV y como respaldo cuando JuanResolve no da copia.
const LT = (function () {
  const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
  const PEDIA = "https://pelispedia.mov";
  const HLS_MIME = "application/x-mpegURL";
  const MIN_HEIGHT = 720;
  const RESOLVE_DEADLINE_MS = 20000;
  const DEADLINE_EXTENSION_MS = 6000;
  const FETCH_MS = 3500;
  const PROBE_MS = 2500;
  const BAD_HOST_TTL_MS = 90000;
  const MAX_EMBEDS = 8;
  const FIRST_WAVE = 4;
    let activeDeadline = RESOLVE_DEADLINE_MS;
    let activeExtension = DEADLINE_EXTENSION_MS;
  const LANG_LABEL = { LAT: "Latino", ESP: "Castellano", SUB: "Subtitulado" };
  const SERVER_LABEL = { vidhide: "Vidhide", voe: "Voe", streamwish: "Streamwish", doodstream: "Dood", filemoon: "Filemoon", rapidvideo: "Rapid", mixdrop: "Mixdrop", streamtape: "Streamtape", okru: "Okru", vidmoly: "Vidmoly", uqload: "Uqload", supervideo: "Supervideo", vidoza: "Vidoza", mp4upload: "Mp4upload", streamlare: "Streamlare", streamvid: "Streamvid", streamhide: "Streamhide", wolfstream: "Wolfstream", lulustream: "Lulustream", fastream: "Fastream", goodstream: "Goodstream", nupload: "Nupload", vimeos: "Vimeos", zures: "Zures" };
  const PRIMARY_ORDER = ["vidhide", "voe", "streamwish"];
  const EXTRA_ORDER = ["mixdrop", "streamtape", "okru", "vidmoly", "uqload", "supervideo", "vidoza", "mp4upload", "streamlare", "streamvid", "streamhide", "wolfstream", "lulustream", "fastream", "goodstream", "nupload", "vimeos", "zures", "filemoon", "doodstream"];
  const HOME_TTL = 5 * 60 * 1000;
  const MSG_NO_RESOLVER = "Falta el motor de reproducción de servidores. Instálalo desde Ajustes → Plugins (repo del resolvedor universal de hosters) y reintenta.";
  const MSG_NEEDS_BROWSER = "Este título solo se abre con navegador web y tu aparato no lo soporta. Prueba en el celular, otro servidor u otro título.";

  function serverLabel(name) { return SERVER_LABEL[name] || (name ? String(name) : "Servidor"); }
  function langLabelOf(lang) { return LANG_LABEL[lang] || "Latino"; }
  function sleepMs(ms) {
    return new Promise((res) => {
      let left = ms;
      const step = () => {
        const chunk = Math.min(5000, left);
        left -= chunk;
        try {
          kino.sleep(chunk).then(() => { if (left > 0) step(); else res(); }).catch(() => res());
        } catch (e) { res(); }
      };
      step();
    });
  }

  const BAD_HOSTS = {};
  function hostOf(url) { try { return new URL(url).hostname; } catch (e) { return ""; } }
  function isBadHost(url) { const h = hostOf(url); const t = BAD_HOSTS[h]; return !!t && (Date.now() - t) < BAD_HOST_TTL_MS; }
  function markBadHost(url) { const h = hostOf(url); if (h) BAD_HOSTS[h] = Date.now(); }

  const VIDHIDE_FAM = /morencius|vidhide|filelion|lionsflix|dhcplay|dhtpre|kravaxxa|smoothpre|dintezuvio|minochinos|callistanise/i;
  const WISH_FAM = /streamwish|strwish|embedwish|wishembed|awish|dwish|mwish|wishfast|sfastwish|flaswish|obeywish|cdnwish|asnwish|flastwish|jodwish|swhoi|swdyu|wishonly|playerwish|hlswish|iplayerhls|hlsflast|ghbrisk|cybervynx|streamhg|hlsflex|hglink|hgplaycdn|vibuxer|audinifer|yuguaab/i;
  const VIDHIDE_MIRRORS = ["morencius.com", "smoothpre.com", "callistanise.com"];
  const WISH_MIRRORS = ["vibuxer.com", "iplayerhls.com", "playerwish.com", "embedwish.com"];

  function log() {
    try { tracePush(Array.prototype.slice.call(arguments).join(" ")); } catch (e2) { /* sin traza */ }
    try { kino.log.apply(kino, arguments); } catch (e) {}
  }
  function pack(o) { return JSON.stringify(o); }
  function unpack(ref) {
    if (ref && typeof ref === "object") return ref;
    try { const o = JSON.parse(ref); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; }
  }
  async function getText(url, headers, timeoutMs) {
    if (!/^https?:\/\//i.test(String(url))) return null;
    const opts = { headers: headers || { "User-Agent": UA } };
    if (timeoutMs) opts.timeoutMs = timeoutMs;
    const r = await kino.fetch(url, opts);
    if (!r.ok) return null;
    return await r.text();
  }
  function resolveUrl(base, ref) {
    if (!ref) return "";
    if (/^https?:\/\//i.test(ref)) return ref;
    if (ref[0] === "/") { const m = /^https?:\/\/[^/]+/i.exec(base); return (m ? m[0] : "") + ref; }
    return base.replace(/[^/]*$/, "") + ref;
  }
  function bytesToStr(b) { let s = ""; for (let i = 0; i < b.length; i += 1024) s += String.fromCharCode.apply(null, b.slice(i, i + 1024)); return s; }
  function strToBytes(s) { const o = []; for (let i = 0; i < s.length; i++) o.push(s.charCodeAt(i) & 255); return o; }
  function bytesToHex(bytes) { let o = ""; for (let i = 0; i < bytes.length; i++) o += (bytes[i] & 255).toString(16).padStart(2, "0"); return o; }
  function bytesToB64(bytes) {
    const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; let o = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i] & 255, b = i + 1 < bytes.length ? bytes[i + 1] & 255 : NaN, c = i + 2 < bytes.length ? bytes[i + 2] & 255 : NaN;
      o += B[a >> 2] + B[(a & 3) << 4 | (b || 0) >> 4];
      o += Number.isNaN(b) ? "=" : B[(b & 15) << 2 | (c || 0) >> 6];
      o += Number.isNaN(c) ? "=" : B[c & 3];
    }
    return o;
  }
  function hexToBytes(hex) { const o = []; for (let i = 0; i < hex.length; i += 2) o.push(parseInt(hex.substr(i, 2), 16)); return o; }
  function b64decode(s) {
    const d = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const out = []; s = String(s).replace(/[^A-Za-z0-9+/]/g, "");
    for (let i = 0; i < s.length; i += 4) {
      const c0 = d.indexOf(s[i]), c1 = d.indexOf(s[i + 1]), c2 = d.indexOf(s[i + 2]), c3 = d.indexOf(s[i + 3]);
      const n = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
      out.push((n >> 16) & 255); if (c2 >= 0) out.push((n >> 8) & 255); if (c3 >= 0) out.push(n & 255);
    }
    return out;
  }
  function qualityCap() { let cap = Number(kino.config.get("quality") || "1080") || 0; if (cap < 720 || cap > 1080) cap = 1080; return cap; }

  const SHA_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  function sha256(bytes) {
    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const ml = bytes.length * 8; const msg = bytes.slice();
    msg.push(0x80); while (msg.length % 64 !== 56) msg.push(0);
    const hi = Math.floor(ml / 0x100000000), lo = ml >>> 0;
    msg.push((hi>>>24)&255,(hi>>>16)&255,(hi>>>8)&255,hi&255,(lo>>>24)&255,(lo>>>16)&255,(lo>>>8)&255,lo&255);
    for (let i = 0; i < msg.length; i += 64) {
      const w = new Array(64);
      for (let t = 0; t < 16; t++) w[t] = ((msg[i+4*t]<<24)|(msg[i+4*t+1]<<16)|(msg[i+4*t+2]<<8)|msg[i+4*t+3])>>>0;
      for (let t = 16; t < 64; t++) { const s0 = rotr(w[t-15],7)^rotr(w[t-15],18)^(w[t-15]>>>3), s1 = rotr(w[t-2],17)^rotr(w[t-2],19)^(w[t-2]>>>10); w[t] = (w[t-16]+s0+w[t-7]+s1)>>>0; }
      let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (let t = 0; t < 64; t++) { const S1=rotr(e,6)^rotr(e,11)^rotr(e,25), ch=(e&f)^((~e)&g), t1=(h+S1+ch+SHA_K[t]+w[t])>>>0, S0=rotr(a,2)^rotr(a,13)^rotr(a,22), mj=(a&b)^(a&c)^(b&c), t2=(S0+mj)>>>0; h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0; }
      H[0]=(H[0]+a)>>>0;H[1]=(H[1]+b)>>>0;H[2]=(H[2]+c)>>>0;H[3]=(H[3]+d)>>>0;H[4]=(H[4]+e)>>>0;H[5]=(H[5]+f)>>>0;H[6]=(H[6]+g)>>>0;H[7]=(H[7]+h)>>>0;
    }
    const out = []; for (let t = 0; t < 8; t++) out.push((H[t]>>>24)&255,(H[t]>>>16)&255,(H[t]>>>8)&255,H[t]&255); return out;
  }

  const SBOX = [0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16];
  const RBOX = (function(){ const r = new Array(256); for (let i = 0; i < 256; i++) r[SBOX[i]] = i; return r; })();
  const RCON = [0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36];
  function gmul(a, b) { let p = 0; for (let i = 0; i < 8; i++) { if (b & 1) p ^= a; const hi = a & 0x80; a = (a << 1) & 0xff; if (hi) a ^= 0x1b; b >>= 1; } return p & 0xff; }
  function expandKey(key) {
    if (!key || key.length !== 32) return null;
    const w = []; for (let i = 0; i < 8; i++) w.push([key[4*i]&255,key[4*i+1]&255,key[4*i+2]&255,key[4*i+3]&255]);
    for (let i = 8; i < 60; i++) {
      let t = w[i-1].slice();
      if (i % 8 === 0) { t = [SBOX[t[1]]&255,SBOX[t[2]]&255,SBOX[t[3]]&255,SBOX[t[0]]&255]; t[0] ^= RCON[i/8 - 1]; }
      else if (i % 8 === 4) { t = [SBOX[t[0]]&255,SBOX[t[1]]&255,SBOX[t[2]]&255,SBOX[t[3]]&255]; }
      w[i] = [w[i-8][0]^t[0],w[i-8][1]^t[1],w[i-8][2]^t[2],w[i-8][3]^t[3]];
    }
    return w;
  }
  function addRoundKey(s, w, off) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) s[c*4+r] ^= w[off+c][r]; }
  function invSubBytes(s) { for (let i = 0; i < 16; i++) s[i] = RBOX[s[i]]; }
  function invShiftRows(s) { const t = s.slice(); for (let r = 1; r < 4; r++) for (let c = 0; c < 4; c++) s[c*4+r] = t[((c - r + 4) % 4)*4 + r]; }
  function invMixColumns(s) {
    for (let c = 0; c < 4; c++) {
      const a0=s[c*4],a1=s[c*4+1],a2=s[c*4+2],a3=s[c*4+3];
      s[c*4]   = gmul(a0,14)^gmul(a1,11)^gmul(a2,13)^gmul(a3,9);
      s[c*4+1] = gmul(a0,9)^gmul(a1,14)^gmul(a2,11)^gmul(a3,13);
      s[c*4+2] = gmul(a0,13)^gmul(a1,9)^gmul(a2,14)^gmul(a3,11);
      s[c*4+3] = gmul(a0,11)^gmul(a1,13)^gmul(a2,9)^gmul(a3,14);
    }
  }
  function invBlock(b, w) {
    addRoundKey(b, w, 56);
    for (let r = 13; r >= 1; r--) { invSubBytes(b); invShiftRows(b); addRoundKey(b, w, r*4); invMixColumns(b); }
    invSubBytes(b); invShiftRows(b); addRoundKey(b, w, 0);
    return b;
  }
  function aesCbcDecrypt(data, iv, w) {
    const out = []; let prev = iv.slice();
    for (let i = 0; i + 16 <= data.length; i += 16) {
      const blk = data.slice(i, i+16), dec = invBlock(blk.slice(), w);
      for (let j = 0; j < 16; j++) out.push(dec[j] ^ prev[j]);
      prev = blk;
    }
    let pad = out[out.length-1]; if (pad < 1 || pad > 16) pad = 0;
    return out.slice(0, out.length - pad);
  }
  function deriveKeyHex(challenge, salt) {
    if (kino.crypto && typeof kino.crypto.hash === "function") {
      try {
        const hex = String(kino.crypto.hash("sha256", challenge + salt, { outputEncoding: "hex" })).toLowerCase();
        if (/^[0-9a-f]{64}$/.test(hex)) return hex;
      } catch (e) { log("crypto.hash err", e.message); }
    }
    return bytesToHex(sha256(strToBytes(challenge + salt)));
  }
  function decryptLink(b64, keyHex) {
    const raw = b64decode(b64);
    if (!raw || raw.length < 32) { log("b64 short", raw && raw.length); return null; }
    const ivBytes = raw.slice(0, 16);
    const ctBytes = raw.slice(16);
    const w = expandKey(hexToBytes(keyHex));
    if (w) {
      try {
        const plain = aesCbcDecrypt(ctBytes, ivBytes, w);
        const s = bytesToStr(plain).replace(/`/g, "").trim();
        if (/^https?:\/\//i.test(s)) { log("manual OK", s.slice(0, 55)); return s; }
      } catch (e) { log("manual err", e.message); }
    }
    if (kino.crypto && typeof kino.crypto.decrypt === "function") {
      try {
        const plain = String(kino.crypto.decrypt("aes-256-cbc", {
          key: keyHex, keyEncoding: "hex", iv: bytesToHex(ivBytes), ivEncoding: "hex",
          data: bytesToB64(ctBytes), inputEncoding: "base64", outputEncoding: "utf8"
        }));
        const s = plain.replace(/`/g, "").trim();
        if (/^https?:\/\//i.test(s)) { log("kino.crypto OK", s.slice(0, 55)); return s; }
      } catch (e) { log("kino.crypto err", e && e.message ? e.message : e); }
    }
    return null;
  }

  function extractPedia(html) {
    const start = html.indexOf("dataLink");
    if (start < 0) return null;
    const ob = html.indexOf("[", start); if (ob < 0) return null;
    let depth = 0, inStr = false, esc = false, end = -1;
    for (let i = ob; i < html.length; i++) {
      const c = html[i];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') { inStr = true; continue; }
      if (c === "[") depth++; else if (c === "]") { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end < 0) return null;
    let arr; try { arr = JSON.parse(html.slice(ob, end + 1)); } catch (e) { log("JSON.parse:", e.message); return null; }
    const ch = /LINK_CHALLENGE\s*=\s*'([^']+)'/.exec(html);
    const sa = /LINK_SALT\s*=\s*'([^']+)'/.exec(html);
    const challenge = ch ? ch[1] : "b9fc7b891e8d9aa74d78f8475db3878c";
    const salt = sa ? sa[1] : "6d07665b9850a0db";
    return { arr, keyHex: deriveKeyHex(challenge, salt) };
  }
  function pickEmbeds(arr, lang) {
    const file = arr.find((f) => f.video_language === lang) || arr[0];
    if (!file || !file.sortedEmbeds) return [];
    const byName = {};
    file.sortedEmbeds.forEach((s) => { if (s && s.servername) byName[s.servername] = s; });
    const order = PRIMARY_ORDER.concat(EXTRA_ORDER);
    const picked = [];
    for (const n of order) { if (byName[n] && picked.indexOf(byName[n]) < 0) picked.push(byName[n]); }
    for (const s of file.sortedEmbeds) { if (picked.length >= MAX_EMBEDS) break; if (s && s.servername && picked.indexOf(s) < 0) picked.push(s); }
    return picked.slice(0, MAX_EMBEDS);
  }

  function unpackPE(src) {
    const m = /\}\('(.*)', *(\d+|\[\]), *(\d+), *'(.*)'\.split\('\|'\), *(\d+), *(.*)\)\)/s.exec(String(src));
    if (!m) return "";
    const payload = m[1];
    const radix = m[2] === "[]" ? 62 : parseInt(m[2], 10);
    const symtab = m[4].split("|");
    const ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    function unbase(s) {
      if (radix <= 36) return parseInt(s, radix);
      let ret = 0; const rev = String(s).split("").reverse();
      for (let i = 0; i < rev.length; i++) { const v = ALPHA.indexOf(rev[i]); ret += Math.pow(radix, i) * (v < 0 ? 0 : v); }
      return ret;
    }
    try { return payload.replace(/\b\w+\b/g, (w) => symtab[unbase(w)] || w); } catch (e) { return ""; }
  }
  function findPackedM3u8(up) {
    if (!up) return null;
    for (const k of ["hls4", "hls3", "hls2"]) {
      const m = new RegExp('"' + k + '"\\s*:\\s*"(https?:[^"]+)"').exec(up);
      if (m) return m[1].replace(/\\\//g, "/");
    }
    let m = /file\s*:\s*"(https?:[^"]+\.m3u8[^"]*)"/.exec(up); if (m) return m[1].replace(/\\\//g, "/");
    m = /https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/.exec(up); if (m) return m[0].replace(/\\\//g, "/");
    return null;
  }
  function findM3u8(html) {
    let m = /https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/i.exec(html); if (m) return m[0].replace(/\\\//g, "/");
    m = /https?:\/\/morencius\.com\/stream\/[^"'\s\\]+/i.exec(html); if (m) return m[0].replace(/\\\//g, "/");
    return null;
  }
  function mimeGuess(u) { if (/\.m3u8/i.test(u)) return HLS_MIME; if (/\.mp4|\.m4v|videoplayback/i.test(u)) return "video/mp4"; return undefined; }

  async function streamHealthy(variantUrl, referer) {
    try {
      if (isBadHost(variantUrl)) { log("host en cache mala", hostOf(variantUrl)); return false; }
      let body;
      try {
        body = await getText(variantUrl, { "User-Agent": UA, "Referer": referer }, PROBE_MS);
      } catch (e) {
        log("host inaccesible en sonda", hostOf(variantUrl));
        markBadHost(variantUrl);
        return false;
      }
      if (!body) return true;
      if (body.indexOf("#EXT-X-STREAM-INF:") >= 0) return true;
      const lines = body.split(/\r?\n/); let seg = null;
      for (const l of lines) { if (l && l.charAt(0) !== "#") { seg = l; break; } }
      if (!seg) return true;
      const abs = resolveUrl(variantUrl, seg);
      let r;
      try {
        r = await kino.fetch(abs, { headers: { "User-Agent": UA, "Referer": referer, "Range": "bytes=0-1" }, timeoutMs: PROBE_MS });
      } catch (e) { return true; }
      let st = r && r.status;
      if (st === 404 || st === 410) {
        try {
          r = await kino.fetch(abs, { headers: { "User-Agent": UA, "Referer": referer }, timeoutMs: PROBE_MS });
          st = r && r.status;
        } catch (e) { return true; }
      }
      if (st === 404 || st === 410) { log("segment 404 confirmado", abs.slice(0, 45)); markBadHost(abs); return false; }
      return true;
    } catch (e) {
      return true;
    }
  }

  async function pinQuality(url, referer) {
    try {
      const cap = qualityCap();
      const body = await getText(url, { "User-Agent": UA, "Referer": referer }, FETCH_MS);
      if (!body) return { url: url, height: 0, muxed: true };
      if (body.indexOf("#EXT-X-STREAM-INF:") < 0) return { url: url, height: 0, muxed: true };
      if (/#EXT-X-MEDIA:[^\r\n]*TYPE=AUDIO/.test(body)) {
        log("master multi-idioma: master REAL (audio), ULTIMO recurso");
        return { url: url, height: 0, muxed: false };
      }
      const lines = body.split(/\r?\n/); let best = null;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
        const res = /RESOLUTION=(\d+)x(\d+)/.exec(lines[i]); const next = lines[i+1];
        if (!next || next.indexOf("#") === 0) continue;
        const h = res ? Number(res[2]) : 0;
        if (h > cap) continue;
        if (!best || h > best.h) best = { h: h, url: resolveUrl(url, next) };
      }
      if (!best) return { url: url, height: 0, muxed: true };
      if (best.h < MIN_HEIGHT) { log("pin descarta lowq", best.h); return null; }
      log("pinned", best.h + "p", best.url.slice(0, 50));
      return { url: best.url, height: best.h, muxed: true };
    } catch (e) {
      log("pinQuality err", (e && e.message) || e);
      return null;
    }
  }

  function mirrorUrls(url) {
    let h; try { h = new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return []; }
    const idm = /\/(?:embed|e|v|d)\/([A-Za-z0-9]+)/.exec(url);
    if (!idm) return [];
    const id = idm[1];
    const out = [];
    if (VIDHIDE_FAM.test(h)) {
      for (const m of VIDHIDE_MIRRORS) { if (m !== h) { out.push("https://" + m + "/v/" + id); out.push("https://" + m + "/embed/" + id); } }
    } else if (WISH_FAM.test(h)) {
      for (const m of WISH_MIRRORS) { if (m !== h) out.push("https://" + m + "/e/" + id); }
    }
    return out.slice(0, 1);
  }

  function streamFromPinned(pinned, referer, label, baseStream) {
    let s;
    if (baseStream) { s = baseStream; s.url = pinned.url; }
    else { s = { url: pinned.url, mime: HLS_MIME, headers: { Referer: referer, "User-Agent": UA } }; }
    if (!s.mime) s.mime = HLS_MIME;
    if (!s.headers) s.headers = { Referer: referer, "User-Agent": UA };
    if (pinned.height) s.label = (label + " · " + pinned.height + "p").slice(0, 48);
    else if (pinned.muxed === false) s.label = (label + " · master audio").slice(0, 48);
    if (!s.label || s.label.indexOf("undefined") >= 0) s.label = (label || "Servidor").slice(0, 48);
    s._height = pinned.height;
    s._muxed = pinned.muxed;
    return s;
  }

  async function viaDirect(embedUrl, referer, label) {
    const urls = [embedUrl].concat(mirrorUrls(embedUrl));
    let firstNoHealthy = null;
    for (const u of urls) {
      let eh = null;
      try {
        eh = await getText(u, { "User-Agent": UA, "Referer": referer, "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "es-ES,es;q=0.9,en-US;q=0.8" }, FETCH_MS);
      } catch (e) { eh = null; }
      if (!eh) continue;
      let m3u8 = findM3u8(eh);
      if (!m3u8) {
        const pm = /p,a,c,k,e,d[\s\S]*?<\/script>/.exec(eh);
        if (pm) m3u8 = findPackedM3u8(unpackPE(pm[0]));
      }
      if (!m3u8) continue;
      const abs = resolveUrl(u, m3u8);
      const pinned = await pinQuality(abs, u);
      if (!pinned) continue;
      const s = streamFromPinned(pinned, u, label, { mime: HLS_MIME, headers: { Referer: u, "User-Agent": UA } });
      if (pinned.muxed === false || await streamHealthy(pinned.url, u)) { log("direct OK", u.slice(0, 42)); return s; }
      if (!firstNoHealthy) firstNoHealthy = s;
    }
    if (firstNoHealthy) { log("direct OK(no-healthy)"); return firstNoHealthy; }
    return null;
  }

  let _resolverUp = null;
  async function probeResolver() {
    if (_resolverUp !== null) return _resolverUp;
    try { await kino.plugins.call("resolver", "normalizeHost", { url: "https://probe.invalid/" }); _resolverUp = true; }
    catch (err) { _resolverUp = !((err && err.code) === "provider_missing"); }
    log("resolverUp", _resolverUp);
    return _resolverUp;
  }
  async function rankEmbeds(dec) {
    try {
      const urls = dec.map((x) => x.url);
      const r = await kino.plugins.call("resolver", "rank", { urls: urls });
      const sc = r && Array.isArray(r.scores) ? r.scores : null;
      if (sc && sc.length === urls.length) {
        const kept = dec.map((x, i) => ({ x: x, s: typeof sc[i] === "number" ? sc[i] : 0 })).filter((o) => o.s >= 0);
        kept.sort((a, b) => b.s - a.s);
        log("rank", kept.map((o) => o.x.srv.servername + ":" + o.s).join(","));
        if (kept.length) return { list: kept.map((o) => o.x), allowed: true };
      }
      return { list: dec, allowed: true };
    } catch (e) {
      const code = e && e.code ? e.code : "";
      log("rank err", code || e.message);
      if (code === "not_allowed") return { list: dec, allowed: false };
      return { list: dec, allowed: true };
    }
  }
  function resolverStream(s, defaultReferer, baseLabel) {
    if (!s || !s.url || !/^https?:\/\//i.test(s.url)) return null;
    if (s.kind === "bytes") { log("skip bytes stream"); return null; }
    const hdrs = {};
    if (Array.isArray(s.headers)) for (const h of s.headers) { if (h && h.name && h.value != null) hdrs[h.name] = String(h.value); }
    if (s.referer && !hdrs.Referer) hdrs.Referer = s.referer;
    if (!hdrs.Referer) hdrs.Referer = defaultReferer;
    if (!hdrs["User-Agent"]) hdrs["User-Agent"] = UA;
    const stream = { url: s.url, headers: hdrs };
    const mime = s.mime || (s.kind === "hls" ? HLS_MIME : mimeGuess(s.url));
    if (mime) stream.mime = mime;
    let label = baseLabel;
    if (s.server) label += " · " + serverLabel(String(s.server).toLowerCase());
    stream.label = label.slice(0, 48);
    return stream;
  }
  function attachSubs(stream, res) {
    if (stream && res && Array.isArray(res.subtitles) && res.subtitles.length) {
      stream.subtitles = res.subtitles.map((x) => ({ url: x.url, lang: x.lang || "es", label: x.label || "Sub" }));
    }
    return stream;
  }
  async function viaResolver(embedUrl, referer, label) {
    const cap = qualityCap();
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await kino.plugins.call("resolver", "resolve", { url: embedUrl, referer: referer });
        if (!res || !Array.isArray(res.streams) || !res.streams.length) { log("resolver empty", (res && res.error) || "empty"); return null; }
        let capMuxHealthy = null, muxHealthy = null, capMuxAny = null, muxAny = null, masterAny = null;
        const n = Math.min(res.streams.length, 3);
        for (let i = 0; i < n; i++) {
          const base = resolverStream(res.streams[i], referer, label);
          if (!base) continue;
          const ref2 = base.headers.Referer || referer;
          const pinned = await pinQuality(base.url, ref2);
          if (!pinned) continue;
          const main = streamFromPinned(pinned, ref2, label, base);
          const entry = { main: main, res: res };
          if (pinned.height === cap && pinned.muxed) {
            if (!capMuxAny) capMuxAny = entry;
            if (!capMuxHealthy && await streamHealthy(main.url, ref2)) capMuxHealthy = entry;
          } else if (pinned.muxed && pinned.height >= MIN_HEIGHT) {
            if (!muxAny) muxAny = entry;
            if (!muxHealthy && await streamHealthy(main.url, ref2)) muxHealthy = entry;
          } else if (!pinned.muxed && !masterAny) {
            masterAny = entry;
          }
        }
        const pick = capMuxHealthy || muxHealthy || capMuxAny || muxAny || masterAny;
        if (pick) {
          const tag = pick === capMuxHealthy ? "cap,muxed"
            : pick === muxHealthy ? "muxed"
            : pick === capMuxAny ? "cap,muxed(sin-confirmar)"
            : pick === muxAny ? "muxed(sin-confirmar)" : "master+audio(ultimo)";
          log("resolver OK(" + tag + ")", (pick.main.url || "").slice(0, 55));
          return attachSubs(pick.main, pick.res);
        }
        log("resolver sin candidatos");
        return null;
      } catch (e) {
        const code = e && e.code ? e.code : "";
        log("resolver call err", code || (e && e.message));
        if (code !== "timeout" && code !== "network") return null;
      }
    }
    return null;
  }
  let _browserDead = false;
  function hasBrowser() { return typeof kino.browser === "object" && kino.browser && typeof kino.browser.capture === "function"; }
  async function viaBrowser(url, referer, label, timeoutMs) {
    if (_browserDead || !hasBrowser()) return null;
    try {
      const page = await kino.browser.capture(url, { timeoutMs: Math.max(3000, Math.min(18000, Number(timeoutMs) || 18000)), headers: { Referer: referer, "User-Agent": UA }, match: "\\.m3u8|\\.mp4" });
      const best = (page && page.media || []).find((m) => /m3u8/i.test(m.url)) || (page && page.media && page.media[0]);
      if (best) { log("browser OK", best.url.slice(0, 55)); const s = { url: best.url, mime: best.mime || HLS_MIME, headers: best.headers || { Referer: referer, "User-Agent": UA }, label: (label + " · navegador").slice(0, 48) }; s._height = 0; s._muxed = true; return s; }
    } catch (e) {
      const code = e && e.code ? e.code : "";
      log("browser err", code || e.message);
      if (code === "browser_unavailable") _browserDead = true;
    }
    return null;
  }

  function firstAny(tasks) {
    return new Promise((done) => {
      let pending = tasks.length, settled = false;
      if (!pending) { done(null); return; }
      tasks.forEach((t) => t.then((r) => {
        if (settled) return;
        if (r) { settled = true; done(r); return; }
        pending -= 1; if (pending === 0) { settled = true; done(null); }
      }).catch(() => { pending -= 1; if (pending === 0 && !settled) { settled = true; done(null); } }));
    });
  }
  function scoreOf(res, cap) {
    const h = res._height || 0; const mux = res._muxed !== false;
    let s = 0;
    if (h === cap) s += 4; else if (h >= MIN_HEIGHT) s += 2; else if (h === 0) s += 1;
    if (mux) s += 1;
    return s;
  }
  function firstValidPreferring(tasks, cap) {
    const IDEAL = 5;
    return new Promise((done) => {
      let pending = tasks.length, settled = false, fallback = null, extended = false;
      const finish = () => { if (!settled) { settled = true; done(fallback); } };
      if (!pending) { done(null); return; }
      const atDeadline = () => {
        if (settled) return;
        if (fallback && fallback._muxed === false && pending > 0 && !extended && activeExtension > 0) {
          extended = true;
          log("prorroga: esperando un 1080 fijo antes del master");
          sleepMs(activeExtension).then(atDeadline);
          return;
        }
        finish();
      };
      sleepMs(activeDeadline).then(atDeadline);
      tasks.forEach((t) => t.then((res) => {
        if (settled) return;
        if (res) {
          if (scoreOf(res, cap) === IDEAL) { settled = true; done(res); return; }
          if (!fallback || scoreOf(res, cap) > scoreOf(fallback, cap)) fallback = res;
        }
        pending -= 1;
        if (pending === 0) finish();
      }).catch(() => { pending -= 1; if (pending === 0 && !settled) finish(); }));
    });
  }

  async function tmdb(path, params) {
    await null;
    const lang = (params && params.language) || "es-MX";
    if (typeof kino.tmdb === "function") { try { return await kino.tmdb(path, params || {}); } catch (e) { log("kino.tmdb:", e.message); } }
    const key = String(kino.config.get("tmdbKey") || "").trim();
    if (!key) throw kino.error("unavailable", "sin llave de TMDB", { userMessage: "Escribe tu llave de TMDB en Configurar." });
    let url = "https://api.themoviedb.org/3" + path + "?api_key=" + encodeURIComponent(key) + "&language=" + encodeURIComponent(lang);
    if (params) for (const k in params) { if (k !== "language") url += "&" + k + "=" + encodeURIComponent(params[k]); }
    const r = await kino.fetch(url); if (!r.ok) throw kino.error("network", "TMDB " + r.status); return await r.json();
  }
  function toItem(r, kindForced) {
    const kind = kindForced || (r.media_type === "tv" ? "series" : "movie");
    const year = String(r.release_date || r.first_air_date || "").slice(0, 4);
    return { id: "t"+r.id, ref: pack({ k: kind, t: r.id, ti: r.title||r.name||"", ot: r.original_title||r.original_name||"" }), title: String(r.title||r.name||"Sin título"), kind, year: year||undefined, poster: r.poster_path ? "https://image.tmdb.org/t/p/w500"+r.poster_path : undefined, backdrop: r.backdrop_path ? "https://image.tmdb.org/t/p/w1280"+r.backdrop_path : undefined, overview: r.overview||undefined, originalTitle: r.original_title||r.original_name||undefined, rating: typeof r.vote_average==="number" ? Math.round(r.vote_average*10)/10 : undefined, ids: { tmdb: r.id }, badges: ["Latino"] };
  }

  async function search(query) {
    const q = String(query.q || "").trim(); if (!q) return [];
    const data = await tmdb("/search/multi", { query: q, include_adult: false });
    const res = (data.results || []).filter((r) => (r.media_type === "movie" || r.media_type === "tv") && r.id);
    res.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return res.slice(0, 40).map((r) => toItem(r));
  }
  async function searchKind(kind, query) {
    const q = String(query.q || "").trim(); if (!q) return [];
    const data = await tmdb("/search/" + kind, { query: q, include_adult: false });
    const res = (data.results || []).filter((r) => r && r.id);
    res.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return res.slice(0, 40).map((r) => toItem(r, kind === "tv" ? "series" : "movie"));
  }
  async function scopedSearch(ref, query) {
    await null;
    const r = String(ref || "");
    if (r === "all-movie") return searchKind("movie", query);
    if (r === "all-tv") return searchKind("tv", query);
    return search(query);
  }

  const HOME_ROWS = [
    { id: "all-movie", title: "Todas las películas", genre: "peliculas", path: "/discover/movie", params: { sort_by: "popularity.desc" }, kind: "movie" },
    { id: "all-tv", title: "Todas las series", genre: "series", path: "/discover/tv", params: { sort_by: "popularity.desc" }, kind: "series" },
    { id: "trend-movie", title: "Películas tendencia", genre: "peliculas", path: "/trending/movie/week", kind: "movie" },
    { id: "now-movie", title: "Estrenos de cine", genre: "peliculas", path: "/movie/now_playing", kind: "movie" },
    { id: "pop-movie", title: "Películas populares", genre: "peliculas", path: "/movie/popular", kind: "movie" },
    { id: "top-movie", title: "Películas mejor valoradas", genre: "peliculas", path: "/movie/top_rated", kind: "movie" },
    { id: "gen-accion", title: "Acción", genre: "peliculas", path: "/discover/movie", params: { with_genres: "28" }, kind: "movie" },
    { id: "gen-aventura", title: "Aventura", genre: "peliculas", path: "/discover/movie", params: { with_genres: "12" }, kind: "movie" },
    { id: "gen-anim", title: "Animación", genre: "peliculas", path: "/discover/movie", params: { with_genres: "16" }, kind: "movie" },
    { id: "gen-comedia", title: "Comedia", genre: "peliculas", path: "/discover/movie", params: { with_genres: "35" }, kind: "movie" },
    { id: "gen-crimen", title: "Crimen", genre: "peliculas", path: "/discover/movie", params: { with_genres: "80" }, kind: "movie" },
    { id: "gen-doc", title: "Documentales", genre: "peliculas", path: "/discover/movie", params: { with_genres: "99" }, kind: "movie" },
    { id: "gen-drama", title: "Drama", genre: "peliculas", path: "/discover/movie", params: { with_genres: "18" }, kind: "movie" },
    { id: "gen-familia", title: "Familia", genre: "peliculas", path: "/discover/movie", params: { with_genres: "10751" }, kind: "movie" },
    { id: "gen-fantasia", title: "Fantasía", genre: "peliculas", path: "/discover/movie", params: { with_genres: "14" }, kind: "movie" },
    { id: "gen-historia", title: "Historia", genre: "peliculas", path: "/discover/movie", params: { with_genres: "36" }, kind: "movie" },
    { id: "gen-terror", title: "Terror", genre: "peliculas", path: "/discover/movie", params: { with_genres: "27" }, kind: "movie" },
    { id: "gen-misterio", title: "Misterio", genre: "peliculas", path: "/discover/movie", params: { with_genres: "9648" }, kind: "movie" },
    { id: "gen-romance", title: "Romance", genre: "peliculas", path: "/discover/movie", params: { with_genres: "10749" }, kind: "movie" },
    { id: "gen-scifi", title: "Ciencia ficción", genre: "peliculas", path: "/discover/movie", params: { with_genres: "878" }, kind: "movie" },
    { id: "gen-thriller", title: "Thriller", genre: "peliculas", path: "/discover/movie", params: { with_genres: "53" }, kind: "movie" },
    { id: "gen-guerra", title: "Guerra", genre: "peliculas", path: "/discover/movie", params: { with_genres: "10752" }, kind: "movie" },
    { id: "gen-western", title: "Western", genre: "peliculas", path: "/discover/movie", params: { with_genres: "37" }, kind: "movie" },
    { id: "trend-tv", title: "Series tendencia", genre: "series", path: "/trending/tv/week", kind: "series" },
    { id: "pop-tv", title: "Series populares", genre: "series", path: "/tv/popular", kind: "series" },
    { id: "top-tv", title: "Series mejor valoradas", genre: "series", path: "/tv/top_rated", kind: "series" },
    { id: "gen-accion-tv", title: "Acción y aventura (series)", genre: "series", path: "/discover/tv", params: { with_genres: "10759" }, kind: "series" },
    { id: "gen-anim-tv", title: "Animación (series)", genre: "series", path: "/discover/tv", params: { with_genres: "16" }, kind: "series" },
    { id: "gen-comedia-tv", title: "Comedia (series)", genre: "series", path: "/discover/tv", params: { with_genres: "35" }, kind: "series" },
    { id: "gen-crimen-tv", title: "Crimen (series)", genre: "series", path: "/discover/tv", params: { with_genres: "80" }, kind: "series" },
    { id: "gen-doc-tv", title: "Documentales (series)", genre: "series", path: "/discover/tv", params: { with_genres: "99" }, kind: "series" },
    { id: "gen-drama-tv", title: "Drama (series)", genre: "series", path: "/discover/tv", params: { with_genres: "18" }, kind: "series" },
    { id: "gen-kids-tv", title: "Infantil (series)", genre: "series", path: "/discover/tv", params: { with_genres: "10762" }, kind: "series" },
    { id: "gen-misterio-tv", title: "Misterio (series)", genre: "series", path: "/discover/tv", params: { with_genres: "9648" }, kind: "series" },
    { id: "gen-scifi-tv", title: "Sci-Fi y fantasía (series)", genre: "series", path: "/discover/tv", params: { with_genres: "10765" }, kind: "series" },
    { id: "gen-western-tv", title: "Western (series)", genre: "series", path: "/discover/tv", params: { with_genres: "37" }, kind: "series" }
  ];
  async function loadRowItems(row, page) {
    let d = await tmdb(row.path, Object.assign({ page: page }, row.params || {}));
    let items = (d.results || []).slice(0, 20).map((r) => toItem(r, row.kind));
    if (!items.length) {
      try {
        d = await tmdb(row.path, Object.assign({ page: page, language: "en-US" }, row.params || {}));
        items = (d.results || []).slice(0, 20).map((r) => toItem(r, row.kind));
      } catch (e) {}
    }
    return items;
  }
  async function home() {
    await null;
    try {
      const cached = kino.storage.get("lt.home");
      if (cached) { const o = JSON.parse(cached); if (o && o.at && Date.now() - o.at < HOME_TTL && Array.isArray(o.rows) && o.rows.length) return o.rows; }
    } catch (e) {}
    const results = await Promise.all(HOME_ROWS.map(async (row) => {
      try {
        const items = await loadRowItems(row, 1);
        if (!items.length) return null;
        return { id: row.id, title: row.title, genre: row.genre, ref: row.id, items: items };
      } catch (e) { log("home fila:", row.id, e.message); return null; }
    }));
    const rows = results.filter(Boolean);
    try { kino.storage.set("lt.home", JSON.stringify({ at: Date.now(), rows: rows }), { ttlMs: HOME_TTL }); } catch (e) {}
    return rows;
  }
  async function browse(ref, cursor) {
    await null;
    const row = HOME_ROWS.find((r) => r.id === ref);
    if (!row) throw kino.error("not_found", "fila desconocida");
    const page = Math.max(1, Number(cursor || "1") || 1);
    const items = await loadRowItems(row, page);
    return { items: items, next: items.length ? String(page + 1) : undefined };
  }
  async function episodes(ref) {
    const o = unpack(ref); const t = Number(o.t); await null; if (!t) throw kino.error("not_found", "serie sin id");
    const show = await tmdb("/tv/"+t, {});
    const seasons = (show.seasons||[]).filter((s)=>s.season_number>0).sort((a,b)=>a.season_number-b.season_number).slice(0,15);
    const per = await Promise.all(seasons.map(async (s)=>{ try { const det = await tmdb("/tv/"+t+"/season/"+s.season_number, {}); return (det.episodes||[]).map((e)=>({ season: s.season_number, number: e.episode_number, ref: pack({ k:"series", t, ti: show.name||"", ot: show.original_name||"", s: s.season_number, e: e.episode_number }), title: e.name||("Episodio "+e.episode_number), still: e.still_path ? "https://image.tmdb.org/t/p/w500"+e.still_path : undefined, overview: e.overview||undefined, airDate: e.air_date||undefined, runtimeMinutes: e.runtime||undefined })); } catch (e2) { log("temp:", s.season_number, e2.message); return []; } }));
    const eps = []; for (const l of per) for (const e of l) eps.push(e);
    return { series: { title: show.name||o.ti, poster: show.poster_path ? "https://image.tmdb.org/t/p/w500"+show.poster_path : undefined, backdrop: show.backdrop_path ? "https://image.tmdb.org/t/p/w1280"+show.backdrop_path : undefined, overview: show.overview||undefined, year: String(show.first_air_date||"").slice(0,4)||undefined, rating: typeof show.vote_average==="number" ? Math.round(show.vote_average*10)/10 : undefined, ids: { tmdb: t } }, episodes: eps };
  }

  function pickStreamFrom(list, resolverOk) {
    return firstValidPreferring(list.map((x) => (async () => {
      const tasks = [ viaDirect(x.url, PEDIA + "/", x.label).catch(() => null) ];
      if (resolverOk) tasks.push(viaResolver(x.url, PEDIA + "/", x.label).catch(() => null));
      const s = await firstAny(tasks);
      if (s) s._server = x.srv.servername;
      return s;
    })().catch(() => null)), qualityCap());
  }

  async function resolveTitle(o, budgetMs) {
    await null;
    const startedAt = Date.now();
    o = o || {};
    if (!o.t) throw kino.error("not_found", "ref sin título");
    const isSeries = o.k === "series" || o.k === "tv";
    let lang = String(o.lang || "LAT");
    if (lang === "es-MX" || lang === "es") lang = "LAT";
    else if (lang === "es-ES") lang = "ESP";
    activeDeadline = Math.max(4000, Number(budgetMs) || RESOLVE_DEADLINE_MS);
    activeExtension = Math.max(0, Math.min(DEADLINE_EXTENSION_MS, activeDeadline - 14000));
    const langLabel = langLabelOf(lang);
    const cap = qualityCap();

    const boot = await Promise.all([
      (async () => { if (o.imdb) return o.imdb; const d = isSeries ? await tmdb("/tv/"+o.t+"/external_ids", {}) : await tmdb("/movie/"+o.t, {}); return d.imdb_id; })(),
      probeResolver()
    ]);
    const imdb = boot[0];
    let resolverOk = boot[1];
    if (imdb && !o.imdb) o.imdb = imdb;
    if (!imdb) throw kino.error("not_found", "sin imdb", { userMessage: "PelisPedia no encontró el título." });

    const path = isSeries ? "/vidurl/"+imdb+"-"+Number(o.s||1)+"x"+String(Number(o.e||1)).padStart(2,"0")+"/" : "/vidurl/"+imdb+"/";
    let html = null;
    try {
      html = await getText(PEDIA + path, { "User-Agent": UA, "Referer": PEDIA + "/", "Accept": "text/html,application/xhtml+xml" });
    } catch (e) {
      throw kino.error("unavailable", "pedia sin red", { userMessage: "PelisPedia no respondió (red). Reintenta en unos segundos." });
    }
    if (!html) throw kino.error("not_found", "pedia sin html", { userMessage: "PelisPedia no respondió. Reintenta." });
    const pk = extractPedia(html);
    if (!pk) throw kino.error("not_found", "sin dataLink", { userMessage: "PelisPedia cambió su formato. Reintenta en unos días." });
    const embeds = pickEmbeds(pk.arr, lang);

    let all = embeds.filter((s) => s && s.servername).map((srv) => ({ srv: srv, url: decryptLink(srv.link, pk.keyHex), label: serverLabel(srv.servername) + " · " + langLabel })).filter((x) => x.url);
    log("embeds", embeds.map((e)=>e.servername).join(","), "resolverUp", resolverOk, "cap", cap, "key", pk.keyHex.slice(0, 12));
    if (!all.length) throw kino.error("not_found", "sin embeds descifrados", { userMessage: "PelisPedia cambió su formato. Reintenta en unos días." });
    if (resolverOk) {
      const rk = await rankEmbeds(all);
      all = rk.list;
      resolverOk = rk.allowed;
    }

    let dec = all;
    if (o.p) {
      const chosen = all.filter((x) => x.srv.servername === o.p);
      if (chosen.length) { dec = chosen; log("alternative elegida:", o.p); }
    }

    let stream = await pickStreamFrom(dec.slice(0, FIRST_WAVE), resolverOk);
    if (!stream && o.p && all.length > dec.length) {
      log("alternative sin stream; reintento con todos los servidores");
      stream = await pickStreamFrom(all.slice(0, FIRST_WAVE), resolverOk);
    }
    if (!stream) {
      // Navegador primero sobre los enlaces de embed: el capturador ve el m3u8
      // que la página pide y no depende del resolutor.
      for (let i = 0; i < dec.length && i < 2; i += 1) {
        const leftMs = activeDeadline - (Date.now() - startedAt);
        if (leftMs < 3000) break;
        const viaPage = await viaBrowser(dec[i].url, PEDIA + "/", dec[i].label, leftMs);
        if (viaPage) { viaPage._server = dec[i].srv && dec[i].srv.servername; stream = viaPage; break; }
      }
    }
    if (!stream) {
      const restMs = activeDeadline - (Date.now() - startedAt);
      if (restMs >= 3000) stream = await viaBrowser(PEDIA + path, PEDIA + "/", "PelisPedia · " + langLabel, restMs);
    }

    if (stream) {
      const srvName = stream._server || o.p || null;
      delete stream._server; delete stream._height; delete stream._muxed;
      stream.expiresInSeconds = 7200;
      const alts = altsFor(srvName, o, embeds, lang);
      if (alts.length) stream.alternatives = alts;
      log("servidor actual:", srvName || "(navegador)", "| alternatives:", alts.length);
      return stream;
    }
    throw kino.error("not_found", "sin stream " + embeds.map((e)=>e.servername).join(","), { userMessage: resolverOk ? MSG_NEEDS_BROWSER : MSG_NO_RESOLVER });
  }
  function altsFor(done, o, embeds, lang) {
    const langLabel = langLabelOf(lang);
    return embeds
      .filter((s) => s && s.servername && s.servername !== done)
      .slice(0, 8)
      .map((s) => ({ label: serverLabel(s.servername) + " · " + langLabel, ref: pack(Object.assign({}, o, { p: s.servername, lang })) }));
  }  
async function details(o) {
  await null;
  const t = Number(o && o.t);
  if (!t) return null;
  const isSeries = o.k === "series" || o.k === "tv";
  const d = await tmdb(isSeries ? "/tv/" + t : "/movie/" + t, {});
  const year = String(d.first_air_date || d.release_date || "").slice(0, 4);
  return {
    title: String(d.title || d.name || o.ti || ""),
    poster: d.poster_path ? "https://image.tmdb.org/t/p/w500" + d.poster_path : undefined,
    backdrop: d.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + d.backdrop_path : undefined,
    overview: d.overview || undefined,
    year: year || undefined,
    ids: { tmdb: t }
  };
}
async function listEpisodes(t, o) {
  await null;
  return await episodes(pack({ k: "series", t: Number(t), ti: (o && o.ti) || "", ot: (o && o.ot) || "" }));
}
// Cadena alternativa para un enlace de embed concreto (copias de JuanResolve
// cuando el resolutor no da enlace): extraccion directa y, si no, navegador.
async function embedStream(url, referer, label, budgetMs) {
  await null;
  const startedAt = Date.now();
  const limit = Math.max(3000, Math.min(16000, Number(budgetMs) || 6000));
  const ref0 = referer || PEDIA + "/";
  const name = label || "Servidor";
  activeDeadline = limit;
  activeExtension = 0;
  let stream = await viaDirect(url, ref0, name);
  if (!stream) {
    const restMs = limit - (Date.now() - startedAt);
    if (restMs >= 2500) stream = await viaBrowser(url, ref0, name, restMs);
  }
  if (!stream) return null;
  delete stream._height; delete stream._muxed;
  stream.expiresInSeconds = 7200;
  return stream;
}
return {
  home: async function () { await null; return await home(); },
  browse: async function (ref, cursor) { await null; return await browse(ref, cursor); },
  search: async function (q) { await null; return await search({ q: q }); },
  episodes: listEpisodes,
  details: details,
  resolveTitle: resolveTitle,
  embedStream: embedStream
};

})();

function baseRef(ref) {
  const raw = String(ref || "");
  const bar = raw.indexOf("|");
  return bar < 0 ? raw : raw.slice(0, bar);
}

// Copia del título en el catálogo; null si no hay o no responde.
async function jrStream(media, id, season, episode, lang, leftMs) {
  note("jrStream start media=" + media + " id=" + id + " season=" + season + " episode=" + episode + " lang=" + lang);
  try {
    if (typeof kino.plugins !== "object" || !kino.plugins) {
      note("jrStream no plugins object");
      return null;
    }
    if (!jrReady()) {
      note("jrStream not ready");
      return null;
    }
    let index = null;
    try { index = JSON.parse(kino.storage.get(JR_INDEX) || "{}"); } catch (e) {
      note("jrStream index parse error code=" + (e && e.code ? e.code : "unknown"));
      return null;
    }
    if (!index) {
      note("jrStream index null");
      return null;
    }
    const part = index[String(id)];
    note("jrStream id=" + id + " part=" + (part === undefined ? "undefined" : part) + " indexKeys=" + Object.keys(index).length);
    if (part === undefined) {
      note("jrStream id not in index");
      return null;
    }
    let doc = null;
    try { doc = jrDoc(part); } catch (e) {
      note("jrStream part parse error code=" + (e && e.code ? e.code : "unknown"));
      return null;
    }
    if (!doc) {
      note("jrStream part parse error code=unknown");
      return null;
    }
    const list = doc && doc.titles ? doc.titles[String(id)] : null;
    note("jrStream list length=" + (Array.isArray(list) ? list.length : 0));
    if (!list || !list.length) {
      note("jrStream empty list");
      return null;
    }

    // Solo copias en latino. Si el título no tiene ninguna, se conservan las
    // demás para que siga siendo reproducible.
    const latino = [];
    const rest = [];
    for (let i = 0; i < list.length; i += 1) {
      const entry = list[i];
      if (!entry || !entry[0]) continue;
      if (media === "tv") {
        if (entry[3] == null || entry[4] == null) continue;
        if (String(entry[3]) !== String(season) || String(entry[4]) !== String(episode)) continue;
      } else if (entry[3] != null) continue;
      const pick = { url: entry[0], kbps: Number(entry[2]) || 0, at: i };
      if (String(entry[1] || "") === "L") latino.push(pick);
      else rest.push(pick);
    }
    let picks = latino.length ? latino : rest;
    note("jrStream picks=" + picks.length + " latino=" + latino.length);
    if (!picks.length) {
      note("jrStream no picks");
      return null;
    }
    // Los más rápidos primero: el catálogo trae los kbps medidos de cada copia.
    picks.sort(function (a, b) { return b.kbps - a.kbps || a.at - b.at; });
    // Las copias marcadas por reportes se usan solo si no queda otra.
    const flagIds = picks.map(function (p) { return copyId(p.url); });
    const flags = picks.length > 1 ? await copiesGet(flagIds, jrCode()).catch(function () { return null; }) : null;
    if (flags && flags.copies) {
      const clean = [];
      const flagged = [];
      for (let i = 0; i < picks.length; i += 1) {
        const info = flags.copies[flagIds[i]];
        if (info && info.flagged) flagged.push(picks[i]);
        else clean.push(picks[i]);
      }
      if (flagged.length) note("jrStream copias marcadas=" + flagged.length);
      if (clean.length) picks = clean.concat(flagged);
    }

    const limit = Math.min(8, picks.length);
    let served = 0;
    const alternatives = [];
    const servedCopies = [];
    let main = null;
    for (let i = 0; i < limit; i += 1) {
      if (leftMs() < 2500) {
        note("jrStream budget low leftMs=" + leftMs());
        break;
      }
      let out = null;
      let url = "";
      let mime = HLS;
      let probe = null;
      // Un 403 puede ser un enlace vencido: se pide la copia otra vez al
      // resolutor (enlace nuevo) antes de pasar a la siguiente.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const restMs = leftMs();
        if (attempt > 0 && restMs < 2500) break;
        const waitCap = Math.max(1500, Math.min(attempt ? 3000 : 5000, restMs - 1200));
        try {
          note("jrStream resolver call i=" + i + (attempt ? " retry" : "") + " waitMs=" + waitCap);
          // Una llamada al resolutor no puede comerse el tiempo del respaldo.
          const raced = await Promise.race([
            kino.plugins.call("resolver", "resolve", { url: picks[i].url }).then(
              function (v) { return { v: v }; },
              function (e) { return { e: e }; }
            ),
            waitMs(waitCap).then(function () { return { timeout: true }; })
          ]);
          if (raced.timeout) {
            note("jrStream resolver timeout i=" + i);
            probe = null;
            break;
          }
          if (raced.e) throw raced.e;
          out = raced.v;
          url = out && typeof out === "object"
            ? (out.url || (out.streams && out.streams[0] && out.streams[0].url) || "")
            : "";
          note("jrStream resolver url present=" + (url ? "yes" : "no") + " mime=" + (out && out.mime) + " error=" + (out && out.error));
          if (!url) break;
          mime = (out && out.mime === "mp4") || /\.mp4(\?|$)/i.test(url) ? MP4 : HLS;
          probe = await probeMaster(url, mime, 2000);
          if (probe.mime) mime = probe.mime;
        } catch (e) {
          note("jr resolver error " + (e && e.code ? e.code : "unknown"));
          probe = null;
          break;
        }
        if (probe.ok || probe.status !== 403) break;
        note("master 403 retry i=" + i);
      }
      if (probe) note("jrStream probe ok=" + probe.ok + " quality=" + probe.quality);
      // El resolutor no dio enlace: se prueba la cadena alternativa sobre el
      // mismo enlace de la copia (extracción directa y navegador).
      if ((!probe || !probe.ok) && leftMs() >= 3500) {
        let embed = null;
        try {
          let refOrigin = "";
          try { refOrigin = new URL(picks[i].url).origin + "/"; } catch (e2) { refOrigin = ""; }
          embed = await LT.embedStream(picks[i].url, refOrigin, "JuanResolve " + (served + 1), Math.min(6500, leftMs() - 1200));
        } catch (e2) { embed = null; }
        if (embed && embed.url) {
          served += 1;
          const entry = {
            url: embed.url, mime: embed.mime || HLS, quality: "",
            headers: embed.headers || HLS_HEADERS, label: "JuanResolve " + served
          };
          servedCopies.push({ id: copyId(picks[i].url), label: entry.label });
          const own = providerSubs(embed.subtitles);
          if (own.length) entry.subtitles = own;
          if (!main) { main = entry; note("jrStream main set (alternativo)"); }
          else { alternatives.push(entry); note("jrStream alternative added total=" + alternatives.length); }
          note("jrStream embed ok i=" + i);
          if (main && leftMs() < 4500) {
            note("jrStream alternatives skipped leftMs=" + leftMs());
            break;
          }
          continue;
        }
        note("jrStream embed null i=" + i);
      }
      if (!probe || !probe.ok) continue;
      served += 1;
      // Kino muestra la etiqueta en el menú "Servidor": nunca el nombre del host.
      const entry = { url: url, mime: mime, quality: probe.quality || "", headers: HLS_HEADERS, label: "JuanResolve " + served };
      servedCopies.push({ id: copyId(picks[i].url), label: entry.label });
      // Subtítulos del servidor: los del resolutor y los que declare su HLS.
      const own = mergeSubs(providerSubs(out && out.subtitles), Array.isArray(probe.subs) ? probe.subs : []);
      if (own.length) {
        entry.subtitles = own;
        note("jrStream server subs=" + own.length);
      }
      if (!main) {
        main = entry;
        note("jrStream main set");
      } else {
        alternatives.push(entry);
        note("jrStream alternative added total=" + alternatives.length);
      }
      if (main && leftMs() < 6000) {
        note("jrStream alternatives skipped leftMs=" + leftMs());
        break;
      }
    }
    if (main) {
      if (alternatives.length) main.alternatives = alternatives;
      main.copies = servedCopies;
      note("stream via jr alternatives=" + alternatives.length);
      return main;
    }
    note("jrStream exhausted picks");
  } catch (e) {
    note("jr error " + (e && e.code ? e.code : "unknown"));
  }
  return null;
}

// Un ajuste de tipo url autoriza ese servidor también para las streams.
function proxyBase() {
  const value = typeof kino.config.get === "function" ? kino.config.get("proxyUrl") : null;
  if (typeof value !== "string" || !value) return DEFAULT_PROXY;
  if (value === "off") return "";
  if (typeof value !== "string" ||
      (value.indexOf("https://") !== 0 && value.indexOf("http://") !== 0)) return "";
  return value.replace(/\/+$/, "");
}

async function activeServer() {
  const base = proxyBase();
  if (!base) return "";
  try {
    const r = await kino.fetch(base + "/health", { maxBytes: 4000, timeoutMs: 4000 });
    if (!r.ok) return "";
    const data = await r.json();
    const n = Number(data && data.server);
    return n === 1 || n === 2 ? String(n) : "";
  } catch (e) {
    return "";
  }
}

// Catálogo del servidor: solo títulos con stream comprobado.
// Se guarda un día entero en el dispositivo: el home abre al instante.
const CATALOG_MS = 24 * 60 * 60 * 1000;
const CATALOG_RETRY_MS = 3 * 60 * 1000;
const CATALOG_KEY = "kinora.catalog";
let catalogCache = null;

function catalogStored() {
  try {
    const raw = kino.storage.get(CATALOG_KEY);
    if (!raw) return null;
    const doc = JSON.parse(raw);
    if (!doc || !Array.isArray(doc.rows) || !doc.rows.length) return null;
    if (Date.now() - Number(doc.at || 0) > CATALOG_MS) return null;
    return doc.rows;
  } catch (e) {
    return null;
  }
}

function catalogStore(rows) {
  try {
    kino.storage.set(CATALOG_KEY, JSON.stringify({ at: Date.now(), rows: rows }));
    return true;
  } catch (e) {
    note("catalog cache write error");
    return false;
  }
}

async function catalogRows() {
  const stored = catalogStored();
  if (stored) {
    note("catalog cache hit rows=" + stored.length);
    catalogCache = { at: Date.now(), rows: stored };
    return stored;
  }
  const worker = proxyBase();
  const token = credential();
  note("catalogRows worker=" + (worker ? "yes" : "no") + " token=" + (token ? "yes" : "no"));
  if (!worker || !token) return null;
  if (catalogCache) {
    const ttl = catalogCache.rows ? CATALOG_MS : CATALOG_RETRY_MS;
    if (Date.now() - catalogCache.at < ttl) return catalogCache.rows;
  }
  try {
    const r = await kino.fetch(worker + "/catalog?t=" + encodeURIComponent(token), {
      timeoutMs: 8000, maxBytes: 400000
    });
    if (!r.ok) {
      note("catalog http " + r.status);
      catalogCache = { at: Date.now(), rows: null };
      return null;
    }
    const data = await r.json();
    const rows = data && data.rows;
    if (!rows || !rows.length) {
      catalogCache = { at: Date.now(), rows: null };
      return null;
    }
    catalogCache = { at: Date.now(), rows: rows };
    catalogStore(rows);
    note("catalog rows=" + rows.length + " total=" + (data.total || "?"));
    return rows;
  } catch (e) {
    note("catalog error " + (e && e.code ? e.code : "unknown"));
    catalogCache = { at: Date.now(), rows: null };
    return null;
  }
}

// Kinora sirve el HLS a peticiones con aspecto de navegador; el reproductor de
// Kino manda su propio UA, así que la firma también los añade.
const HLS_HEADERS = {
  "Accept": "*/*",
  "Origin": BASE,
  "Referer": BASE + "/",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
};

// Una direccion ya comprobada se reutiliza unos minutos: Kinora rechaza
// peticiones repetidas del mismo titulo.
const streamCache = new Map();
const STREAM_CACHE_MS = 8 * 60 * 1000;

async function bestQuality(url, cookie, timeoutMs) {
  try {
    const headers = Object.assign({}, HLS_HEADERS);
    if (cookie) headers.Cookie = cookie;
    const r = await kino.fetch(url, { headers: headers, maxBytes: 20000, timeoutMs: timeoutMs || 8000 });
    if (!r.ok) note("master http " + r.status);
    if (!r.ok) return { ok: false, quality: "" };
    const text = r.text();
    const re = /RESOLUTION=(\d+)x(\d+)/g;
    let m; let best = 0;
    while ((m = re.exec(text)) !== null) {
      const h = Number(m[2]);
      if (h > best) best = h;
    }
    const preview = String(text || "").slice(0, 240).replace(/\s+/g, " ");
    note("master preview=" + JSON.stringify(preview));
    note("master http " + r.status + " quality " + (best ? best + "p" : "unknown"));
    return { ok: true, quality: best ? best + "p" : "" };
  } catch (e) {
    note("master fetch error " + (e && e.code ? e.code : "unknown"));
    return { ok: false, quality: "" };
  }
}


// Comprueba que la direccion responda antes de entregarsela al reproductor.
// Lee la lista maestra y devuelve la calidad. status=403 permite reintentar.
async function probeMaster(url, mime, timeoutMs) {
  if (mime === MP4) {
    const p = await probeMedia(url, MP4, timeoutMs);
    return { ok: p.ok, quality: p.quality, subs: [], status: 0, mime: MP4 };
  }
  try {
    const r = await kino.fetch(url, { headers: Object.assign({}, HLS_HEADERS), maxBytes: 20000, timeoutMs: timeoutMs || 2000 });
    if (!r.ok) {
      note("master http " + r.status);
      return { ok: false, quality: "", subs: [], status: r.status, mime: HLS };
    }
    const text = r.text();
    const preview = String(text || "").slice(0, 120).replace(/\s+/g, " ");
    note("master preview=" + JSON.stringify(preview));
    // Sniff: el resolver puede entregar un MP4 sin extensión ni mime.
    if (text.indexOf("ftyp") >= 0 && text.indexOf("#EXT") < 0) {
      note("master detected=mp4");
      return { ok: true, quality: "", subs: [], status: r.status, mime: MP4 };
    }
    const re = /RESOLUTION=(\d+)x(\d+)/g;
    let m; let best = 0;
    while ((m = re.exec(text)) !== null) {
      const h = Number(m[2]);
      if (h > best) best = h;
    }
    const isHls = text.indexOf("#EXT") >= 0;
    const subs = isHls ? hlsSubs(text, url) : [];
    note("master http " + r.status + " quality " + (best ? best + "p" : "unknown") + " hls_subs=" + (subs.length || 0));
    return { ok: isHls, quality: best ? best + "p" : "", subs: subs, status: r.status, mime: HLS };
  } catch (e) {
    note("master fetch error " + (e && e.code ? e.code : "unknown"));
    return { ok: false, quality: "", subs: [], status: 0, mime: HLS };
  }
}

async function probeMedia(url, mime, timeoutMs) {
  if (mime !== MP4) return bestQuality(url, null, timeoutMs);
  try {
    const headers = Object.assign({}, HLS_HEADERS, { Range: "bytes=0-1" });
    const r = await kino.fetch(url, { headers: headers, maxBytes: 2048, timeoutMs: timeoutMs || 7000 });
    if (r.ok || r.status === 206) return { ok: true, quality: "" };
    note("media http " + r.status);
    return { ok: false, quality: "" };
  } catch (e) {
    note("media error " + (e && e.code ? e.code : "unknown"));
    return { ok: false, quality: "" };
  }
}

// Primera direccion que responde; si la primera esta bloqueada, prueba la siguiente.
async function pickStream(streams, cookie, budgetMs) {
  for (let i = 0; i < streams.length; i += 1) {
    const entry = streams[i] || {};
    const raw = entry.proxy_url || entry.url || "";
    if (!raw) continue;
    const url = raw.charAt(0) === "/" ? BASE + raw : raw;
    const mime = entry.type === "mp4" ? MP4 : HLS;
    const timeoutMs = Math.max(1500, Math.min(3500, budgetMs || 3500));
    const probe = mime === HLS
      ? await bestQuality(url, url.indexOf(BASE + "/") === 0 ? cookie : null, timeoutMs)
      : await probeMedia(url, MP4, timeoutMs);
    if (probe.ok) return { url: url, mime: mime, quality: probe.quality };
  }
  return null;
}

// El motivo sale de las trazas del propio resolve.
function statusReason(lines, error) {
  const has = function (text) { return lines.some(function (l) { return l.indexOf(text) >= 0; }); };
  if (has("provider_missing") || has("jrStream no plugins object")) return "no_resolver";
  if (has("jrStream not ready") || has("catalog not ready")) return "not_ready";
  if (has("resolve skip jr")) return "unsupported";
  if (has("jrStream id not in index") || has("jrStream empty list") || has("jrStream no picks")) return "no_title";
  if (has("jrStream budget low")) return "timeout";
  if (has("jrStream exhausted picks") || has("resolve respaldo error") || has("resolver empty") ||
      has("resolver call err") || has("resolver sin candidatos") || has("browser err") ||
      has("sin stream") || has("pedia sin")) return "no_sources";
  return error && error.code === "timeout" ? "timeout" : "error";
}

// Se espera el envío antes de terminar `resolve`: si no, el motor lo corta.
// Nunca rompe ni cambia la reproducción: si algo falla aquí, se ignora.
async function statusReport(ref, options, started, out, error, lines) {
  try {
    lines = Array.isArray(lines) ? lines : [];
    const token = kino.storage.get(STATUS_TOKEN);
    if (!token) return;
    // Si el servidor falló hace poco, no se vuelve a probar: no suma demoras.
    if (Date.now() - (Number(kino.storage.get(STATUS_FAIL_AT)) || 0) < STATUS_FAIL_MS) return;
    // Una respuesta guardada en caché no prueba nada del servicio.
    if (out && lines.some(function (l) { return l.indexOf("stream cache hit") === 0; })) return;
    const ms = Date.now() - started;
    const left = 19500 - ms; // resolve tiene 20 s en total
    if (left < 400) return;
    const quality = lines.map(function (l) { return /jrStream probe ok=true quality=(\d+p)/.exec(l); })
      .filter(Boolean).map(function (m) { return m[1]; })[0] || "";
    const retry = options && options.retry ? options.retry : null;
    const r = await kino.fetch(STATUS_URL + "/api/report", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: { json: {
        ok: !error,
        reason: error ? statusReason(lines, error) : "",
        ms: ms,
        ref: String(ref || ""),
        lang: (/lang=([^&|]+)/.exec(String(ref || "")) || [])[1] || "",
        streams: out ? 1 + ((out.alternatives && out.alternatives.length) || 0) : 0,
        quality: quality,
        retry: retry ? [retry.reason || retry.code, retry.status].filter(Boolean).join(" ") || "si" : "",
        error: error ? String((error.code ? error.code + ": " : "") + (error.message || "")) : "",
        version: VERSION,
        app: String(kino.appVersion || ""),
        device: String(kino.device || ""),
        logs: lines.slice(0, 100).map(function (l) { return String(l).slice(0, 300); })
      } },
      timeoutMs: Math.max(400, Math.min(2500, left))
    });
    // Token cambiado en el panel: se olvida y se vuelve a leer de la bóveda.
    if (r.status === 401) {
      kino.storage.remove(STATUS_TOKEN);
      kino.storage.remove(STATUS_AT);
    }
    kino.storage.remove(STATUS_FAIL_AT);
  } catch (e) {
    try { kino.storage.set(STATUS_FAIL_AT, String(Date.now())); } catch (x) { /* sin espacio */ }
    note("status report error " + (e && e.code ? e.code : "unknown"));
  }
}

export async function resolve(ref, options) {
  const started = Date.now();
  trace = [];
  let out = null;
  let error = null;
  try {
    out = await resolveStream(ref, options);
  } catch (e) {
    error = e;
  }
  const lines = trace || [];
  trace = null;
  await statusReport(ref, options, started, out, error, lines);
  if (error) throw error; // el error original se relanza idéntico
  return out; // el resultado original se devuelve sin cambios
}

async function resolveStream(ref, options) {
  await null;
  const started = Date.now();
  note("resolve start ref=" + String(ref || "").slice(0, 80));
  const retry = options && options.retry ? options.retry : null;
  const raw = String(ref || "");
  const legacy = legacyRef(raw);
  if (legacy) {
    note("resolve modo alternativo");
    return await LT.resolveTitle(legacy, 17000);
  }
  const bar = raw.indexOf("|");
  const base = bar < 0 ? raw : raw.slice(0, bar);
  const opts = bar < 0 ? "" : raw.slice(bar + 1);
  const plain = opts.indexOf("plain") >= 0;
  let forcedLang = "";
  const lm = /lang=([^&|]+)/.exec(opts);
  if (lm) forcedLang = decodeURIComponent(lm[1]);
  let forcedServer = "";
  const sm = /(?:^|[&|])p=([^&|]+)/.exec(opts);
  if (sm) forcedServer = decodeURIComponent(sm[1]);
  note("resolve base=" + base + " plain=" + plain + " forcedLang=" + forcedLang);

  const BUDGET_MS = 8000;
  const left = () => BUDGET_MS - (Date.now() - started);
  if (!(options && options.retry)) {
    const cached = streamCache.get(base);
    if (cached && Date.now() - cached.at < STREAM_CACHE_MS) {
      // Una copia marcada despues de resolver no puede seguir como principal.
      let stale = false;
      if (Array.isArray(cached.ids) && cached.ids.length) {
        const flags = await copiesGet(cached.ids, jrCode()).catch(function () { return null; });
        if (flags && flags.copies) {
          for (let i = 0; i < cached.ids.length; i += 1) {
            const info = flags.copies[cached.ids[i]];
            if (info && info.flagged) stale = true;
          }
        }
      }
      if (!stale) {
        note("stream cache hit " + base);
        return cached.stream;
      }
      note("stream cache stale (copia marcada) " + base);
      streamCache.delete(base);
    }
  }
  const parts = base.split(":");
  note("resolve parts=" + JSON.stringify(parts));
  let data;
  let params = null;
  let chosen = null;
  if (!plain) {
    const isTv = parts[0] === "tv";
    // Los subtítulos se piden en paralelo mientras se prueban las copias.
    const subsTask = jrSubs(parts[1] || "", isTv ? parts[2] : "", isTv ? parts[3] : "", "");
    const viaJr = await jrStream(isTv ? "tv" : "movie", parts[1], parts[2], parts[3], forcedLang, left);
    note("resolve viaJr=" + (viaJr ? "found" : "null"));
    if (viaJr) {
      const jrInfo = langInfo(forcedLang || "es-MX");
      const jrStreamOut = {
        url: viaJr.url,
        mime: viaJr.mime || HLS,
        expiresInSeconds: 7200,
        headers: HLS_HEADERS,
        label: String(viaJr.label || "JuanResolve 1").slice(0, 48)
      };
      if (Array.isArray(viaJr.alternatives) && viaJr.alternatives.length) {
        jrStreamOut.alternatives = viaJr.alternatives.map(function (a, i) {
          return {
            url: a.url,
            mime: a.mime || HLS,
            headers: a.headers || HLS_HEADERS,
            label: String(a.label || "JuanResolve " + (i + 2)).slice(0, 48)
          };
        });
      }
      // Kino carga estos subtítulos al reproducir y los guarda junto a la descarga.
      // Los del propio servidor van primero: son los de esta copia exacta.
      let subs = [];
      try { subs = await subsTask; } catch (e) { subs = []; }
      const merged = mergeSubs(Array.isArray(viaJr.subtitles) ? viaJr.subtitles : [], Array.isArray(subs) ? subs : []);
      if (merged.length) jrStreamOut.subtitles = merged;
      jrPanelSave(base, viaJr.copies || [{ id: copyId(viaJr.url), label: jrStreamOut.label }]);
      streamCache.set(base, {
        at: Date.now(),
        stream: jrStreamOut,
        ids: (Array.isArray(viaJr.copies) ? viaJr.copies : []).map(function (c) { return c.id; })
      });
      note("stream mode=jr lang=" + jrInfo.name + " subs=" + merged.length + " total_ms=" + (Date.now() - started));
      return jrStreamOut;
    }
  } else {
    note("resolve skip jr (plain)");
  }
  // Respaldo: si JuanResolve no da copia, se prueba la cadena alternativa.
  // Se le deja casi todo el tiempo de `resolve` (20 s), con margen de respuesta.
  if (!plain) {
    try {
      // Se reservan ~2 s para enviar el reporte de estado antes de los 20 s.
      const leftMs = Math.max(3000, Math.min(17000, 17500 - (Date.now() - started)));
      let fbLang = forcedLang;
      if (!fbLang) {
        try { fbLang = String((typeof kino.config.get === "function" && kino.config.get("audioLang")) || "es-MX"); } catch (e) { fbLang = "es-MX"; }
      }
      const fb = await LT.resolveTitle({
        k: parts[0] === "tv" ? "series" : "movie",
        t: Number(parts[1]) || 0,
        ti: "", ot: "",
        s: parts[0] === "tv" ? parts[2] : undefined,
        e: parts[0] === "tv" ? parts[3] : undefined,
        lang: fbLang,
        p: forcedServer || undefined
      }, leftMs);
      if (fb) {
        note("resolve respaldo alternativo");
        return fb;
      }
    } catch (fbErr) {
      note("resolve respaldo error " + (fbErr && fbErr.code ? fbErr.code : "unknown"));
    }
  }
  // Solo JuanResolve: sin camino de Kinora.
  note("resolve not_found");
  throw kino.error("not_found", "JuanResolve no tiene video disponible para este título");
}


// Firma las peticiones del reproductor con la cookie que llegue en el contexto.
export async function sign(arg) {
  await null;
  let cookie = "";
  try {
    cookie = JSON.parse((arg && arg.context) || "{}").c || "";
  } catch (e) {
    cookie = "";
  }
  note("sign " + ((arg && arg.kind) || "?") + " cookie=" + (cookie ? "yes" : "no"));
  const headers = Object.assign({}, HLS_HEADERS);
  if (cookie) headers.Cookie = cookie;
  return { headers: headers };
}

// Subtítulos de Kinora, con caché para no pedirlos dos veces (al reproducir y
// al abrir la lista del reproductor).
const subsCache = new Map();
const SUBS_CACHE_MS = 30 * 60 * 1000;
const SUBS_LANGS = "es,es-MX,es-ES,en,pt-BR,pt-PT";
const SUBS_ORDER = ["es-MX", "es", "es-ES", "en", "pt-BR", "pt-PT"];

function subsRank(lang) {
  const code = String(lang || "");
  const short = code.slice(0, 2);
  for (let i = 0; i < SUBS_ORDER.length; i += 1) {
    if (SUBS_ORDER[i] === code) return i;
  }
  for (let i = 0; i < SUBS_ORDER.length; i += 1) {
    if (SUBS_ORDER[i].slice(0, 2) === short) return i + 0.5;
  }
  return 50;
}

async function jrSubs(id, season, episode, imdb) {
  if (!id && !imdb) return [];
  const key = String(id || imdb) + ":" + (season || "") + ":" + (episode || "");
  const cached = subsCache.get(key);
  if (cached && Date.now() - cached.at < SUBS_CACHE_MS) return cached.list;
  // El Worker pone la sesión de Kinora: la web responde 403 visit_required
  // a una petición sin sesión.
  const worker = proxyBase();
  const token = credential();
  if (!worker || !token) {
    note("subs sin worker o token");
    return [];
  }
  const u = new URL(worker + "/subs");
  u.searchParams.set("t", token);
  u.searchParams.set("media", season ? "tv" : "movie");
  if (id) u.searchParams.set("id", String(id));
  if (imdb) u.searchParams.set("imdb", String(imdb));
  u.searchParams.set("lang", SUBS_LANGS);
  if (season) {
    u.searchParams.set("season", String(season));
    u.searchParams.set("episode", String(episode));
  }
  let data = null;
  try {
    const r = await kino.fetch(u.toString(), { timeoutMs: 6000, maxBytes: 200000 });
    if (!r.ok) {
      note("subs worker http " + r.status);
      return [];
    }
    data = await r.json();
  } catch (e) {
    note("subs error " + (e && e.code ? e.code : "unknown"));
    return [];
  }
  const list = (data && Array.isArray(data.subs) ? data.subs : []).slice();
  list.sort(function (a, b) {
    return subsRank(a && a.language) - subsRank(b && b.language) || (Number(b && b.downloads) || 0) - (Number(a && a.downloads) || 0);
  });
  const out = [];
  const seen = {};
  for (let i = 0; i < list.length && out.length < 8; i += 1) {
    const s = list[i];
    if (!s || !s.file_id) continue;
    const file = String(s.file_id);
    if (seen[file]) continue;
    seen[file] = true;
    out.push({
      lang: String(s.language || "es").slice(0, 16),
      url: worker + "/subs/file?t=" + encodeURIComponent(token) + "&file_id=" + encodeURIComponent(file),
      format: "vtt",
      label: String(s.label || s.language || "Subtítulo").slice(0, 60) || undefined
    });
  }
  if (out.length) subsCache.set(key, { at: Date.now(), list: out });
  note("subs id=" + (id || imdb) + " total=" + out.length);
  return out;
}

export async function subtitles(query) {
  const q = query || {};
  const tv = q.kind === "series";
  const list = await jrSubs(q.tmdbId || "", tv ? (q.season || 1) : "", tv ? (q.episode || 1) : "", q.imdbId || "");
  const wanted = q.languages || [];
  if (!wanted.length) return list;
  const rank = function (s) {
    const i = wanted.indexOf(String(s.lang || "").slice(0, 2));
    return i < 0 ? 99 : i;
  };
  return list.slice().sort(function (a, b) { return rank(a) - rank(b); });
}

// ------------------------------- Pantalla ---------------------------------

const TABS = [
  { value: "inicio", label: "Inicio", labelEn: "Home" },
  { value: "peliculas", label: "Películas", labelEn: "Movies" },
  { value: "series", label: "Series", labelEn: "Series" },
  { value: "tv", label: "TV", labelEn: "TV" }
];

function compact(item) {
  return {
    id: item.id, ref: item.ref, title: item.title, kind: item.kind,
    poster: item.poster, backdrop: item.backdrop,
    year: item.year, rating: item.rating,
    genres: item.genres ? item.genres.slice(0, 3) : undefined
  };
}

function compactRows(rows) {
  const out = [];
  for (let i = 0; i < rows.length && out.length < 8; i += 1) {
    const items = [];
    const list = rows[i].items || [];
    for (let j = 0; j < list.length && items.length < 12; j += 1) items.push(compact(list[j]));
    if (items.length) out.push({ id: rows[i].id, title: rows[i].title, ref: rows[i].ref, items: items });
  }
  return out;
}

async function heroLangs(hero) {
  // Sin camino de Kinora: no se consultan idiomas disponibles.
  return [];
}

function activationScreen(s) {
  const error = s && s.error;
  const meta = jrMeta();
  const phase = (s && s.jrPhase) || "";
  const authing = phase === "auth";
  const complete = phase === "complete";
  const downloading = phase === "download" || (!phase && !!(meta && meta.version && meta.done < meta.parts));
  const maintenance = phase === "maintenance";
  const locked = phase === "locked";
  const total = (meta && meta.totalBytes) || 0;
  const done = (meta && meta.bytes) || 0;
  const percent = complete ? 100 : downloading && total > 0 ? Math.max(0, Math.min(100, Math.floor((done / total) * 100))) : 0;
  const authPercent = Math.max(0, Math.min(100, Number(s && s.jrAuth) || 0));
  const children = [
    {
      type: "Text", key: "jr_act_title", text: "JuanResolve",
      textEn: "JuanResolve", style: "h1", textAlign: "center"
    },
    {
      type: "Text", key: "jr_act_lead",
      text: "Conecta Kino con JuanResolve para el catálogo y la reproducción.",
      textEn: "Connect Kino to JuanResolve for the catalogue and playback.",
      textAlign: "center", color: "secondary"
    }
  ];
  if (maintenance) {
    children.push({
      type: "Text", key: "jr_act_maint",
      text: "Los servidores de JuanResolve están en mantenimiento",
      textEn: "JuanResolve servers are under maintenance",
      textAlign: "center", color: "error"
    });
    children.push({
      type: "Text", key: "jr_act_beta",
      text: "Pide un código de un solo uso al dev si quieres ser beta tester",
      textEn: "Ask the dev for a one-time code if you want to be a beta tester",
      textAlign: "center", color: "secondary"
    });
    children.push({
      type: "Form", key: "jr_beta_form", onSubmitted: "jr_beta",
      children: [
        {
          type: "TextField", key: "code",
          labelText: "Código de un solo uso", labelTextEn: "One-time code"
        },
        {
          type: "ElevatedButton", key: "jr_beta_send",
          labelText: "Continuar", labelTextEn: "Continue",
          submit: true
        }
      ]
    });
  }
  if (locked) {
    children.push({
      type: "Text", key: "jr_act_error", text: String(error || "No se pudo activar. Inténtalo de nuevo."),
      color: "error", textAlign: "center"
    });
    children.push({
      type: "ElevatedButton", key: "jr_act_retry", labelText: "Reintentar", labelTextEn: "Retry",
      onPressed: { event: "jr_activate" }
    });
    children.push({
      type: "Text", key: "jr_act_beta_hint",
      text: "También puedes continuar con un código de un solo uso",
      textEn: "You can also continue with a one-time code",
      textAlign: "center", color: "secondary"
    });
    children.push({
      type: "Form", key: "jr_beta_form", onSubmitted: "jr_beta",
      children: [
        {
          type: "TextField", key: "code",
          labelText: "Código de un solo uso", labelTextEn: "One-time code"
        },
        {
          type: "ElevatedButton", key: "jr_beta_send",
          labelText: "Continuar", labelTextEn: "Continue",
          submit: true
        }
      ]
    });
  }
  if (authing) {
    children.push({
      type: "LinearProgressIndicator", key: "jr_act_progress", value: authPercent / 100,
      labelText: "Autenticando con JuanResolve…",
      labelTextEn: "Authenticating with JuanResolve…"
    });
  } else if (downloading || complete) {
    children.push({
      type: "LinearProgressIndicator", key: "jr_act_progress", value: percent / 100,
      labelText: "Descargando catálogo desde JuanResolve… " + percent + "%",
      labelTextEn: "Downloading catalogue from JuanResolve… " + percent + "%"
    });
  } else if (!maintenance && !locked) {
    children.push({
      type: "Text", key: "jr_act_donate_note",
      text: "Hostear y mantener todo funcionando cuesta tiempo y dinero, apoya al desarrollador con una donación.",
      textEn: "Hosting and keeping everything running costs time and money; support the developer with a donation.",
      textAlign: "center", color: "muted"
    });
    children.push({
      type: "Button", variant: "secondary", key: "jr_act_donate", labelText: "Donar", labelTextEn: "Donate",
      onPressed: { go: { url: { href: JR_DONATE } } }
    });
    children.push({
      type: "ElevatedButton", key: "jr_act_start", labelText: "Activar", labelTextEn: "Activate",
      onPressed: { event: "jr_activate" }
    });
  }
  if (error && !locked) {
    children.push({
      type: "Text", key: "jr_act_error", text: String(error),
      color: "error", textAlign: "center"
    });
  }
  const root = {
    type: "Scaffold", key: "jr_activation",
    appBar: {
      type: "AppBar", key: "jr_act_appbar", mergeWithKinoBar: true, dense: true,
      leading: {
        type: "IconButton", key: "jr_act_close", icon: "close",
        labelText: "Cerrar", labelTextEn: "Close", onPressed: { close: true }
      }
    },
    body: {
      type: "Column", key: "jr_act_body", padding: { compact: 24, expanded: 48 },
      gap: 16, crossAxisAlignment: "center", children: children
    }
  };
  if (authing) root.every = { ms: 1000, event: "jr_auth" };
  else if (complete) root.every = { ms: 1000, event: "jr_finish" };
  else if (downloading) root.every = { ms: 1000, event: "jr_tick" };
  return root;
}

function finishJr() {
  note("finishJr start");
  const meta = jrMeta();
  if (!meta) {
    note("finishJr no meta");
    return { state: { error: null, jrPhase: null, jrAuth: 0 }, toast: "Catálogo actualizado", toastEn: "Catalogue updated" };
  }
  if (meta.indexed) {
    note("finishJr already indexed");
    return { state: { error: null, jrPhase: null, jrAuth: 0 }, toast: "Catálogo actualizado", toastEn: "Catalogue updated" };
  }
  if (!meta.finishCursor) meta.finishCursor = 0;
  const cursor = Number(meta.finishCursor) || 0;
  note("finishJr meta version=" + meta.version + " parts=" + meta.parts + " done=" + meta.done + " cursor=" + cursor);
  const chunkSize = 8;
  const end = Math.min(cursor + chunkSize, Number(meta.parts) || 0);
  // Reinicio limpio al empezar.
  if (cursor === 0) {
    try { kino.storage.remove(JR_INDEX); } catch (e) { /* nada */ }
    try { kino.storage.remove(JR_SEARCH); } catch (e) { /* nada */ }
    try { kino.storage.remove(JR_TOP); } catch (e) { /* nada */ }
    jrIndexMem = null;
  }
  try {
    let index = {};
    try { index = JSON.parse(kino.storage.get(JR_INDEX) || "{}"); } catch (e) { index = {}; }
    let top = [];
    try { top = JSON.parse(kino.storage.get(JR_TOP) || "[]"); } catch (e) { top = []; }
    if (!Array.isArray(top)) top = [];
    const maxYear = new Date().getUTCFullYear();
    let searchLines = [];
    try {
      const raw = kino.storage.get(JR_SEARCH);
      if (typeof raw === "string" && raw) searchLines = raw.split("\n");
    } catch (e) { searchLines = []; }
    for (let n = cursor; n < end; n += 1) {
      const doc = jrDoc(n);
      const titles = doc && doc.titles ? doc.titles : {};
      let partCount = 0;
      for (const key in titles) {
        if (Object.prototype.hasOwnProperty.call(titles, key)) { index[key] = n; partCount += 1; }
      }
      const rows = doc && doc.meta ? doc.meta : {};
      for (const key in rows) {
        if (!Object.prototype.hasOwnProperty.call(rows, key)) continue;
        const row = rows[key];
        if (!Array.isArray(row) || !row[0]) continue;
        searchLines.push(key + "\t" + (row[2] === "s" ? "s" : "m") + "\t" + foldText(row[0]));
        const year = Number(String(row[1] || "").slice(0, 4)) || 0;
        if (year <= maxYear) top.push([key, year, row[2] === "s" ? "s" : "m", String(row[0]), String(row[3] || "")]);
      }
      note("finishJr part " + n + " titles=" + partCount);
    }
    top.sort(function (a, b) { return b[1] - a[1] || Number(b[0]) - Number(a[0]); });
    if (top.length > 200) top.length = 200;
    try { kino.storage.set(JR_TOP, JSON.stringify({ version: meta.version, rows: top })); } catch (e) { /* sin espacio */ }
    kino.storage.set(JR_INDEX, JSON.stringify(index));
    jrIndexMem = index;
    try {
      kino.storage.set(JR_SEARCH, searchLines.join("\n"));
      note("finishJr search index lines=" + searchLines.length);
    } catch (e2) {
      note("finishJr search index too big");
      try { kino.storage.remove(JR_SEARCH); } catch (e3) { /* nada */ }
    }
    meta.finishCursor = end;
    if (end >= (Number(meta.parts) || 0)) {
      meta.indexed = true;
      meta.finishCursor = 0;
      jrSaveMeta(meta);
      note("finishJr index built keys=" + Object.keys(index).length);
      return { state: { error: null, jrPhase: null, jrAuth: 0 }, toast: "Catálogo actualizado", toastEn: "Catalogue updated" };
    }
    jrSaveMeta(meta);
    note("finishJr chunk done cursor=" + end);
    return { state: {} };
  } catch (e) {
    note("finishJr error code=" + (e && e.code ? e.code : "unknown") + " msg=" + (e && e.message ? e.message : ""));
    return { state: { error: "La descarga se interrumpió. Inténtalo de nuevo." } };
  }
}

function logoNode() {
  return {
    type: "Image", key: "kinora_logo", url: LOGO_DATA, aspect: "1:1",
    fit: "contain", w: 24, h: 24, alt: "Kinora", altEn: "Kinora",
    fallback: { type: "Text", text: "K", style: "h5" }
  };
}

function wordmark() {
  return {
    type: "Row", key: "kinora_mark", gap: 8, crossAxisAlignment: "center",
    children: [logoNode(), { type: "Text", key: "kinora_mark_text", text: "KINORA", style: "h5", bold: true }]
  };
}

function pill() {
  return {
    type: "Row", key: "kinora_pill", gap: 4, crossAxisAlignment: "center",
    padding: { top: 0, bottom: 0, start: 12, end: 8 }, h: 48, radius: "full",
    background: "surface", onTap: "nav.menu", tooltip: "Menú", tooltipEn: "Menu",
    children: [wordmark(), { type: "Icon", key: "kinora_pill_chevron", name: "expand_more" }]
  };
}

function roundButton(id, icon, label, labelEn, event) {
  return {
    type: "Stack", key: id + "_holder", w: 48, h: 48, radius: "full", background: "surface",
    children: [{ type: "IconButton", key: id, icon: icon, labelText: label, labelTextEn: labelEn, onPressed: event }]
  };
}

function skeletonNodes() {
  return [
    { type: "Skeleton", key: "kinora_sk_1", shape: "card" },
    { type: "Skeleton", key: "kinora_sk_2", shape: "card" }
  ];
}

function tabBar(active) {
  return { type: "TabBar", key: "kinora_tabs", divider: false, value: active, onChanged: "tab", tabs: TABS };
}

function goData(item) {
  return { ref: item.ref, id: item.id, kind: item.kind, title: item.title };
}

function slide(item, index, insets) {
  const meta = [item.kind === "series" ? "Serie" : "Película"];
  if (item.year) meta.push(String(item.year));
  if (item.genres && item.genres.length) meta.push(item.genres[0]);
  if (item.rating) meta.push("★ " + Number(item.rating).toFixed(1));
  const image = item.backdrop || item.poster;
  const children = [];
  if (image) {
    children.push({
      type: "Image", key: "kinora_slide_img_" + index, url: image, fit: "cover", h: 480,
      alt: item.title, positioned: { top: 0, left: 0, right: 0, bottom: 0 }
    });
  }
  children.push({
    type: "Image", key: "kinora_scrim_" + index, url: SCRIM, fit: "cover", h: 320, alt: "",
    positioned: { left: 0, right: 0, bottom: 0, height: 320 }
  });
  children.push({
    type: "Column", key: "kinora_slide_text_" + index, gap: 12,
    positioned: { left: 16 + insets.left, right: 16 + insets.right, bottom: 8 },
    children: [
      {
        type: "Row", key: "kinora_slide_tag_" + index, alignSelf: "start",
        padding: { x: 8, y: 4 }, radius: "small", background: "primary",
        children: [{ type: "Text", key: "kinora_slide_tag_text_" + index, text: "DESTACADO #" + (index + 1), textEn: "FEATURED #" + (index + 1), style: "label", bold: true }]
      },
      { type: "Text", key: "kinora_slide_title_" + index, text: item.title, style: "h1", bold: true, maxLines: 2 },
      { type: "Text", key: "kinora_slide_meta_" + index, text: meta.join(" · "), style: "caption", color: "muted", maxLines: 1 },
      {
        type: "Row", key: "kinora_slide_buttons_" + index, gap: 8, crossAxisAlignment: "center",
        children: [
          { type: "ElevatedButton", key: "kinora_play_" + index, flex: 1, icon: "play", labelText: "Ver ahora", labelTextEn: "Watch now", onPressed: { go: { play: goData(item) } } },
          { type: "TextButton", key: "kinora_info_" + index, labelText: "Más info", labelTextEn: "More info", onPressed: { go: { title: goData(item) } } }
        ]
      }
    ]
  });
  return {
    type: "Stack", key: "kinora_slide_" + index, h: 480,
    onTap: { go: { title: goData(item) } }, children: children
  };
}

function heroView(items, insets) {
  const slides = [];
  for (let i = 0; i < items.length && slides.length < 5; i += 1) slides.push(slide(items[i], slides.length, insets));
  if (slides.length === 1) return slides[0];
  return { type: "PageView", key: "kinora_hero", h: 480, autoPlayMs: 7000, children: slides };
}

function dubsNode(s) {
  if (!s.hero || !s.heroLangs || s.heroLangs.length < 2) return null;
  const buttons = [];
  for (let i = 0; i < s.heroLangs.length; i += 1) {
    const d = s.heroLangs[i];
    buttons.push({
      type: "TextButton", key: "kinora_dub_" + i, labelText: d.label,
      onPressed: { go: { play: { ref: d.ref, id: s.hero.id, kind: s.hero.kind, title: s.hero.title } } }
    });
  }
  return {
    type: "Column", key: "kinora_dubs", gap: 4,
    children: [
      { type: "Text", key: "kinora_dubs_title", text: "Doblajes de " + s.hero.title, textEn: "Dubs for " + s.hero.title, style: "caption", color: "muted", maxLines: 1 },
      { type: "Row", key: "kinora_dubs_row", wrap: true, gap: 8, children: buttons }
    ]
  };
}

function rankRow(rows) {
  for (let i = 0; i < rows.length; i += 1) {
    if (/popular|trend|tendencia/i.test(rows[i].id + " " + rows[i].title)) return rows[i];
  }
  return rows[1] || null;
}

function topNode(row) {
  const cells = [];
  for (let i = 0; i < row.items.length && i < RANK_ART.length; i += 1) {
    const item = row.items[i];
    const art = RANK_ART[i];
    // Alto 160: póster de 107 dp montado sobre la mitad derecha del número.
    const numW = Math.round(art.w * 0.75);
    const left = Math.round(numW * 0.6);
    const boxes = [160, 200, 240];
    let width = boxes[boxes.length - 1];
    for (let j = 0; j < boxes.length; j += 1) if (boxes[j] >= left + 107) { width = boxes[j]; break; }
    const children = [];
    if (item.poster || item.backdrop) {
      children.push({
        type: "Image", key: "kinora_top_img_" + i, url: item.poster || item.backdrop, aspect: "2:3",
        fit: "cover", h: 160, radius: "medium", alt: item.title,
        positioned: { left: left, top: 0, width: 107, height: 160 }
      });
    }
    children.push({
      type: "Image", key: "kinora_top_num_" + i, url: art.url, aspect: art.w + ":160", fit: "contain", h: 120,
      alt: String(i + 1), positioned: { left: 0, bottom: 0, width: numW, height: 120 }
    });
    cells.push({
      type: "Stack", key: "kinora_top_" + i, w: width, h: 160,
      onTap: { go: { title: goData(item) } }, children: children
    });
  }
  return {
    type: "Column", key: "kinora_top", gap: 8,
    children: [
      { type: "Text", key: "kinora_top_title", text: "Top 10 en Kinora", textEn: "Top 10 on Kinora", style: "h4", bold: true },
      { type: "SingleChildScrollView", key: "kinora_top_scroll", direction: "horizontal", gap: 8, children: cells }
    ]
  };
}

export async function settingsStatus() {
  const server = await activeServer();
  return {
    serverStatus: server
      ? "👌 - Usando servidor " + server + " de JuanResolver"
      : "Servidor no disponible"
  };
}

function insetsOf(ctx) {
  const i = (ctx && ctx.insets) || {};
  return { top: Number(i.top) || 0, bottom: Number(i.bottom) || 0, left: Number(i.left) || 0, right: Number(i.right) || 0 };
}

function homeBody(s, active, insets) {
  const side = { top: 0, bottom: 0, start: 16, end: 16 };
  const rows = s.rows || [];
  const hero = active === "inicio" && rows.length ? rows[0].items : null;
  const below = [];
  below.push({
    type: "Button", key: "kinora_donate", variant: "secondary",
    labelText: "Donar", labelTextEn: "Donate",
    onPressed: { go: { url: { href: JR_DONATE } } }
  });
  if (jrImporting()) {
    const pct = jrImportPct();
    below.push({
      type: "Column", key: "kinora_importing_box", gap: 6,
      children: [
        {
          type: "Text", key: "kinora_importing", style: "caption", color: "muted",
          text: "Descargando catálogo… " + pct + " %",
          textEn: "Downloading catalog… " + pct + " %"
        },
        { type: "LinearProgressIndicator", key: "kinora_importing_bar", value: pct / 100 }
      ]
    });
  }
  if (!rows.length) {
    // Mientras el catálogo de Kinora llega: pantalla de carga visible.
    if (!s.loaded) {
      below.push({
        type: "CircularProgressIndicator", key: "kinora_loading",
        text: "Cargando catálogo…", textEn: "Loading catalog…"
      });
    }
    below.push.apply(below, skeletonNodes());
  } else {
    if (hero) {
      const dubs = dubsNode(s);
      if (dubs) below.push(dubs);
    }
    const top = active === "inicio" ? rankRow(rows) : null;
    if (top) below.push(topNode(top));
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (top && row.id === top.id) continue;
      below.push({
        type: "titleRail", key: "kinora_rail_" + row.id,
        title: row.title, items: row.items, ref: row.ref || undefined, size: "medium"
      });
    }
  }
  if (s.server) {
    below.push({
      type: "Text", key: "kinora_server",
      text: "👌 - Usando servidor " + s.server + " de JuanResolver",
      textEn: "👌 - Using server " + s.server + " from JuanResolver",
      style: "caption", color: "muted"
    });
  }

  const head = hero
    ? heroView(hero, insets)
    : { type: "Spacer", key: "kinora_head_gap", h: rows.length ? 80 : 480 };
  return [
    head,
    { type: "Column", key: "kinora_rows", gap: 24, padding: side, crossAxisAlignment: "stretch", children: below },
    { type: "Spacer", key: "kinora_end", h: 32 }
  ];
}

function subScreen(key, title, titleEn, nodes) {
  return {
    type: "Scaffold", key: key, onBack: "nav.home",
    appBar: {
      type: "AppBar", key: key + "_appbar", mergeWithKinoBar: true, dense: true, divider: false,
      leading: { type: "IconButton", key: key + "_back", icon: "arrow_back", labelText: "Atrás", labelTextEn: "Back", onPressed: "nav.home" },
      title: title, titleEn: titleEn
    },
    body: {
      type: "SingleChildScrollView", key: key + "_scroll",
      children: [{ type: "Column", key: key + "_content", padding: { compact: 16, expanded: 32 }, gap: 16, children: nodes }]
    }
  };
}


function tvCompact(item) {
  const out = {
    id: String(item.id || ""),
    ref: item.ref,
    title: String(item.title || ""),
    kind: item.kind === "series" ? "series" : "movie"
  };
  if (item.poster) out.poster = item.poster;
  if (item.year) out.year = String(item.year);
  if (typeof item.rating === "number") out.rating = item.rating;
  if (item.ids && item.ids.tmdb) out.ids = { tmdb: Number(item.ids.tmdb) };
  return out;
}

function tvRowsState(rows) {
  const out = [];
  for (let i = 0; i < rows.length && out.length < 6; i += 1) {
    const items = [];
    const list = rows[i].items || [];
    for (let j = 0; j < list.length && items.length < 15; j += 1) items.push(tvCompact(list[j]));
    if (items.length) out.push({ id: String(rows[i].id || ("row" + i)), title: String(rows[i].title || "Kinora"), items: items });
  }
  return out;
}

function tvScreen(s) {
  const rows = Array.isArray(s.tvRows) ? s.tvRows : [];
  if (s.tvView === "search") {
    const nodes = [{
      type: "TextField", key: "kinora_tv_q", kind: "search",
      labelText: "Buscar en Kinora", labelTextEn: "Search Kinora", onSubmitted: "tv_search"
    }];
    if (s.tvSearchItems && s.tvSearchItems.length) {
      nodes.push({
        type: "titleGrid", key: "kinora_tv_grid", items: s.tvSearchItems,
        columns: { compact: 3, medium: 4, expanded: 6 }
      });
    } else if (s.tvQuery) {
      nodes.push({ type: "Text", key: "kinora_tv_empty", text: "Sin resultados para " + s.tvQuery, color: "muted" });
    }
    return {
      type: "Scaffold", key: "kinora_tv_search", onBack: "tv_home",
      appBar: {
        type: "AppBar", key: "kinora_tv_search_bar", mergeWithKinoBar: true, dense: true, divider: false,
        leading: { type: "IconButton", key: "kinora_tv_search_back", icon: "arrow_back", labelText: "Atrás", labelTextEn: "Back", onPressed: { event: "tv_home" } },
        title: { type: "Text", key: "kinora_tv_search_title", text: "Buscar", textEn: "Search", style: "h5" }
      },
      body: {
        type: "SingleChildScrollView", key: "kinora_tv_search_scroll",
        children: [{ type: "Column", key: "kinora_tv_search_body", padding: { compact: 16, expanded: 32 }, gap: 16, children: nodes }]
      }
    };
  }
  const body = [];
  if (s.tvError) {
    body.push({ type: "Text", key: "kinora_tv_error", text: String(s.tvError), color: "error" });
    body.push({ type: "ElevatedButton", key: "kinora_tv_retry", labelText: "Reintentar", labelTextEn: "Retry", onPressed: { event: "tv_refresh" } });
  }
  if (!rows.length && !s.tvLoaded) {
    body.push({ type: "CircularProgressIndicator", key: "kinora_tv_loading", text: "Cargando catálogo...", textEn: "Loading catalog..." });
  }
  for (let i = 0; i < rows.length; i += 1) {
    body.push({ type: "titleRail", key: "kinora_tv_row_" + i, title: rows[i].title, items: rows[i].items, size: "large" });
  }
  return {
    type: "Scaffold", key: "kinora_tv_screen",
    appBar: {
      type: "AppBar", key: "kinora_tv_bar", mergeWithKinoBar: true, dense: true, divider: false,
      leading: { type: "IconButton", key: "kinora_tv_close", icon: "close", labelText: "Cerrar", labelTextEn: "Close", onPressed: { close: true } },
      title: { type: "Text", key: "kinora_tv_title", text: "Kinora", style: "h5" },
      actions: [
        { type: "IconButton", key: "kinora_tv_search_btn", icon: "search", labelText: "Buscar", labelTextEn: "Search", onPressed: { event: "tv_open_search" } },
        { type: "IconButton", key: "kinora_tv_refresh_btn", icon: "refresh", labelText: "Recargar", labelTextEn: "Reload", onPressed: { event: "tv_refresh" } }
      ]
    },
    body: {
      type: "SingleChildScrollView", key: "kinora_tv_scroll",
      children: [
        { type: "Column", key: "kinora_tv_body", gap: 20, padding: { compact: 12, expanded: 24 }, crossAxisAlignment: "stretch", children: body },
        { type: "Spacer", key: "kinora_tv_end", h: 32 }
      ]
    }
  };
}

async function tvEvent(name, value, s) {
  if (name === "open") {
    try {
      const rows = await LT.home();
      return { state: { tvView: "home", tvRows: tvRowsState(rows), tvLoaded: true, tvError: null } };
    } catch (e) {
      note("tv home error " + (e && e.code ? e.code : "unknown"));
      return { state: { tvView: "home", tvRows: s.tvRows || [], tvLoaded: true, tvError: "No se pudo cargar el catálogo." } };
    }
  }
  if (name === "tv_home") return { state: { tvView: "home", tvError: null } };
  if (name === "tv_refresh") {
    try { kino.storage.remove("lt.home"); } catch (e) { /* sin espacio */ }
    try {
      const rows = await LT.home();
      return { state: { tvView: "home", tvRows: tvRowsState(rows), tvLoaded: true, tvError: null }, toast: "Actualizado" };
    } catch (e) {
      return { state: { tvError: "No se pudo cargar el catálogo." } };
    }
  }
  if (name === "tv_open_search") {
    return { state: { tvView: "search", tvQuery: "", tvSearchItems: s.tvSearchItems || [] }, ui: [{ focus: "kinora_tv_q" }] };
  }
  if (name === "tv_search") {
    const q = typeof value === "string" ? value.trim() : "";
    if (!q) return { state: { tvQuery: "", tvSearchItems: [] } };
    try {
      const items = await LT.search(q);
      const out = [];
      for (let i = 0; i < items.length && out.length < 24; i += 1) out.push(tvCompact(items[i]));
      return { state: { tvQuery: q, tvSearchItems: out } };
    } catch (e) {
      return { state: { tvQuery: q, tvSearchItems: [] }, toast: "No se pudo buscar" };
    }
  }
  return null;
}

export async function screen(ctx) {
  const s = (ctx && ctx.state) || {};
  if (isTvDevice(ctx)) return tvScreen(s);
  if (s.jrPhase) return activationScreen(s);
  // Con acceso, el home de Kinora se abre aunque el catálogo completo siga
  // descargándose; sin acceso, la bóveda decide si hay que activar.
  if (!jrToken()) {
    if (s.jrChecked) return activationScreen(s);
    // Primera entrada sin activar: comprueba la bóveda automáticamente.
    const token = await jrVaultToken(false);
    if (JR_TOKEN_RE.test(token)) {
      try {
        return activationScreen(Object.assign({}, s, await jrStart(token), { jrChecked: true }));
      } catch (e) {
        const code = e && e.code ? e.code : "unavailable";
        note("jr auto " + code);
        if (code === "no_catalog") {
          return activationScreen(Object.assign({}, s, { jrChecked: true, jrPhase: "maintenance" }));
        }
        return activationScreen(Object.assign({}, s, {
          jrChecked: true, jrPhase: "locked", error: jrVaultMessage(code)
        }));
      }
    }
    const reason = jrVaultLastError();
    note("jr auto locked reason=" + reason);
    return activationScreen(Object.assign({}, s, {
      jrChecked: true, jrPhase: "locked", error: jrVaultMessage(reason)
    }));
  }
  const tv = !!ctx && ctx.device === "tv";
  let active = "inicio";
  for (let i = 0; i < TABS.length; i += 1) if (TABS[i].value === s.tab) active = s.tab;

  if (s.view === "menu") return menuView(active);

  if (s.view === "search") {
    const nodes = [{
      type: "TextField", key: "kinora_q", kind: "search",
      labelText: "Buscar en Kinora", labelTextEn: "Search Kinora", onSubmitted: "search"
    }];
    if (s.searchItems && s.searchItems.length) {
      nodes.push({
        type: "titleGrid", key: "kinora_search_grid", items: s.searchItems,
        columns: { compact: 3, medium: 4, expanded: 6 }
      });
    } else if (s.query) {
      nodes.push({ type: "Text", key: "kinora_search_empty", text: "Sin resultados para " + s.query, textEn: "No results for " + s.query, color: "muted" });
    }
    return subScreen("kinora_search", "Buscar", "Search", nodes);
  }

  const caps = (ctx && ctx.caps) || [];
  const immersive = !tv && caps.indexOf("immersive") >= 0;
  const insets = immersive ? insetsOf(ctx) : { top: 0, bottom: 0, left: 0, right: 0 };
  const content = homeBody(s, active, insets);
  const back = active === "inicio" ? {} : { onBack: "nav.home" };
  const search = roundButton("kinora_search_btn", "search", "Buscar", "Search", "open_search");
  const reload = roundButton("kinora_refresh_btn", "refresh", "Recargar", "Reload", "refresh");

  if (tv) {
    return withTick({
      type: "Scaffold", key: "kinora_screen", ...back,
      appBar: {
        type: "AppBar", key: "kinora_appbar", mergeWithKinoBar: true, dense: true, divider: false,
        leading: { type: "IconButton", key: "kinora_close", icon: "close", labelText: "Cerrar", labelTextEn: "Close", onPressed: { close: true } },
        title: { type: "Row", key: "kinora_title_row", gap: 16, children: [wordmark(), tabBar(active)] },
        actions: [
          { type: "IconButton", key: "kinora_tv_search", icon: "search", labelText: "Buscar", labelTextEn: "Search", onPressed: "open_search" },
          { type: "IconButton", key: "kinora_tv_refresh", icon: "refresh", labelText: "Recargar", labelTextEn: "Reload", onPressed: "refresh" }
        ]
      },
      body: { type: "SingleChildScrollView", key: "kinora_scroll", children: content }
    });
  }

  // Inmersivo: Kino pinta su propia X arriba a la derecha, así que se deja libre ese hueco.
  const top = insets.top + 8;
  const end = insets.right + (immersive ? 64 : 12);
  const layers = [
    { type: "SingleChildScrollView", key: "kinora_scroll", positioned: { top: 0, left: 0, right: 0, bottom: 0 }, children: content },
    { ...pill(), positioned: { top: top, left: insets.left + 12 } },
    { ...reload, positioned: { top: top, right: end + 56 } },
    { ...search, positioned: { top: top, right: end } }
  ];
  const root = {
    type: "Scaffold", key: "kinora_screen", ...back,
    body: { type: "Stack", key: "kinora_cine", children: layers }
  };
  if (immersive) root.immersive = true;
  return withTick(root);
}

// La descarga avanza solo mientras la pantalla está abierta.
function withTick(root) {
  const meta = jrMeta();
  if (meta && (!jrReady() || !meta.indexed)) root.every = { ms: 1000, event: "jr_tick" };
  return root;
}

function menuView(active) {
  const items = [];
  for (let i = 0; i < TABS.length; i += 1) {
    const t = TABS[i];
    const isSel = t.value === active;
    items.push({
      type: "Row", key: "kinora_menu_" + t.value, gap: 12, crossAxisAlignment: "center",
      padding: { top: 12, bottom: 12, start: 16, end: 16 }, radius: "medium",
      background: isSel ? "primary" : "surface",
      onTap: "nav." + t.value,
      children: [
        { type: "Icon", key: "kinora_menu_icon_" + t.value, name: t.value === "inicio" ? "home" : t.value === "peliculas" ? "movie" : t.value === "series" ? "tv" : "play" },
        { type: "Text", key: "kinora_menu_label_" + t.value, text: t.label, textEn: t.labelEn, style: "body" }
      ]
    });
  }
  items.push({ type: "Divider", key: "kinora_menu_div" });
  items.push({ type: "Row", key: "kinora_menu_search", gap: 12, crossAxisAlignment: "center", padding: { top: 12, bottom: 12, start: 16, end: 16 }, radius: "medium", background: "surface", onTap: "open_search", children: [ { type: "Icon", key: "kinora_menu_si", name: "search" }, { type: "Text", key: "kinora_menu_sl", text: "Buscar", textEn: "Search", style: "body" } ] });
  items.push({ type: "Row", key: "kinora_menu_refresh", gap: 12, crossAxisAlignment: "center", padding: { top: 12, bottom: 12, start: 16, end: 16 }, radius: "medium", background: "surface", onTap: "refresh", children: [ { type: "Icon", key: "kinora_menu_ri", name: "refresh" }, { type: "Text", key: "kinora_menu_rl", text: "Recargar", textEn: "Reload", style: "body" } ] });

  return {
    type: "Scaffold", key: "kinora_menu_screen",
    appBar: {
      type: "AppBar", key: "kinora_menu_appbar", mergeWithKinoBar: true, dense: true, divider: false,
      leading: { type: "IconButton", key: "kinora_menu_back", icon: "arrow_back", labelText: "Atrás", labelTextEn: "Back", onPressed: "nav.home" },
      title: { type: "Text", key: "kinora_menu_title", text: "Menú", textEn: "Menu", style: "h5" }
    },
    body: {
      type: "Column", key: "kinora_menu_body", children: [
        { type: "SingleChildScrollView", key: "kinora_menu_scroll", flex: 1, children: [{ type: "Column", key: "kinora_menu_list", padding: { compact: 12, expanded: 24 }, gap: 8, children: items }] }
      ]
    }
  };
}

async function loadTab(tab) {
  if (tab === "peliculas") {
    const r = await browse("browse|movie|popular", null);
    return { rows: [{ id: "peliculas", title: "Películas populares", ref: "browse|movie|popular", items: r.items }] };
  }
  if (tab === "series") {
    const r = await browse("browse|tv|popular", null);
    return { rows: [{ id: "series", title: "Series populares", ref: "browse|tv|popular", items: r.items }] };
  }
  if (tab === "tv") {
    const r = await browse("browse|tv|tv", null);
    return { rows: [{ id: "tv", title: "Series y anime en tendencia", ref: "browse|tv|tv", items: r.items }] };
  }
  const rows = await home();
  return { rows: rows, hero: rows.length && rows[0].items.length ? rows[0].items[0] : null };
}

export async function screenEvent(ev) {
  const name = ev && ev.name ? String(ev.name) : "";
  const s = (ev && ev.state) || {};
  let value = ev && ev.value !== undefined ? ev.value : ev && ev.arg;
  if (typeof value === "string" && (value.charAt(0) === '"' || value.charAt(0) === "{")) {
    try { value = JSON.parse(value); } catch (e) { /* se deja como texto */ }
  }

  if (name.indexOf("tv_") === 0 || (name === "open" && isTvDevice(null))) {
    const tvResult = await tvEvent(name, value, s);
    if (tvResult) return tvResult;
  }

  // Reintento manual: vuelve a leer la bóveda (sin caché) y activa.
  if (name === "jr_activate") {
    const token = await jrVaultToken(true);
    if (!JR_TOKEN_RE.test(token)) {
      const reason = jrVaultLastError();
      note("jr activate locked reason=" + reason);
      return { state: { jrPhase: "locked", jrChecked: true, error: jrVaultMessage(reason) } };
    }
    try {
      return { state: await jrStart(token) };
    } catch (e) {
      const code = e && e.code ? e.code : "unavailable";
      note("jr activate start " + code);
      if (code === "no_catalog") return { state: { jrPhase: "maintenance", jrChecked: true, error: null } };
      return { state: { jrPhase: "locked", jrChecked: true, error: jrVaultMessage(code) } };
    }
  }

  // Código de un solo uso (respaldo cuando la bóveda no entrega el secreto).
  if (name === "jr_beta") {
    let codeValue = value;
    if (codeValue && typeof codeValue === "object") codeValue = codeValue.code;
    const code = String(codeValue || "").trim();
    if (!code) return { state: { jrPhase: "maintenance", jrChecked: true, error: "Escribe el código de un solo uso." } };
    try {
      const res = await jrApi("/v1/auth/redeem", { method: "POST", body: { code: code }, timeoutMs: 8000 });
      if (!res || res.ok !== true || !res.token) throw { code: "code_invalid" };
      return { state: await jrStart(res.token) };
    } catch (e) {
      note("jr beta " + (e && e.code ? e.code : "unknown"));
      return { state: { jrPhase: "maintenance", jrChecked: true, error: "Código inválido o ya usado. Pide otro al dev." } };
    }
  }

  // Solo anima la barra: ya no toca la bóveda ni la red (eso se hizo en jr_activate).
  if (name === "jr_auth") {
    const step = Number(s.jrAuth) || 0;
    const next = Math.min(100, step + 50);
    if (next < 100) return { state: { jrAuth: next, jrSame: !!s.jrSame } };
    return { state: { jrPhase: s.jrSame ? "complete" : "download", jrAuth: 100, jrSame: false } };
  }

  // Versión sin cambios: se muestra 100 % un instante y se entra al catálogo.
  if (name === "jr_finish") {
    return {
      state: { jrPhase: null, jrAuth: 0, error: null },
      toast: "Catálogo actualizado", toastEn: "Catalogue updated"
    };
  }

  if (name === "jr_tick") {
    const meta = jrMeta();
    if (!meta || !meta.version) return { state: {} };
    if (meta.done >= meta.parts) return finishJr();
    const token = jrToken();
    try {
      // Una parte por latido: el porcentaje sube poco a poco, sin saltos.
      const n = meta.done;
      const r = await kino.fetch(jrBase() + "/v1/catalog/part?n=" + n, {
        headers: { Authorization: "Bearer " + token }, timeoutMs: 8000
      });
      if (!r.ok) throw { code: "http_" + r.status };
      const body = r.base64();
      const hash = kino.crypto.hash("sha256", body, { inputEncoding: "base64" });
      if (String(meta.hashes[n] || "").toLowerCase() !== String(hash).toLowerCase()) {
        throw { code: "bad_hash" };
      }
      // Se guarda el gzip tal cual: ocupa mucho menos que el texto plano.
      kino.storage.set(JR_PART + n, body);
      meta.done = n + 1;
      meta.bytes += Number(meta.sizes[n]) || 0;
      jrSaveMeta(meta);
    } catch (e) {
      note("jr catalog " + (e && e.code ? e.code : "unknown"));
      return { state: { error: "La descarga se interrumpió. Inténtalo de nuevo." }, toast: "La descarga se interrumpió. Inténtalo de nuevo." };
    }
    if (meta.done >= meta.parts) return finishJr();
    return { state: {} };
  }

  if (name === "activate") {
    try {
      if (typeof kino.sleep === "function") await kino.sleep(3000);
      if (typeof kino.vault !== "object") throw { code: "not_available" };
      const token = await jrVaultToken(true);
      if (!JR_TOKEN_RE.test(token)) throw { code: jrVaultLastError() };
      kino.storage.set(CREDENTIAL_KEY, token);
      return {
        state: { error: null, tab: "inicio" },
        ui: [{ hide: "kinora_act_progress" }],
        toast: "Kinora activado correctamente",
        toastEn: "Kinora activated successfully"
      };
    } catch (err) {
      const code = err && err.code;
      const msg = jrVaultMessage(code);
      return {
        state: { error: msg },
        ui: [{ hide: "kinora_act_progress" }, { show: "kinora_activate_btn" }]
      };
    }
  }

  if (name === "open") {
    statusSync().catch(function () { /* se ignora */ });
    const tab = s.tab || "inicio";
    // Vuelta al plugin: se comprueba el catálogo una vez. Si hay uno nuevo, la
    // descarga empieza y el home de Kinora se abre igual, sin tapar la pantalla.
    const started = {};
    // Sin token del worker: se lee la bóveda, como mucho una vez cada 10 min.
    // Así abrir el plugin no espera a la bóveda en cada entrada.
    if (!credential() && Date.now() - vaultTriedAt > 10 * 60 * 1000) {
      vaultTriedAt = Date.now();
      try { await jrVaultToken(true); }
      catch (e) { note("jr open vault " + (e && e.code ? e.code : "unavailable")); }
    }
    const metaNow = jrMeta();
    const checkedAt = Number(metaNow && metaNow.checkedAt) || 0;
    // El manifiesto se pide como mucho cada 12 h: abrir el plugin es instantáneo.
    // Un plugin nuevo comprueba el manifiesto una vez: así un catálogo
    // republicado se descarga sin esperar 12 horas.
    const manifestStale = !metaNow || !metaNow.version || Date.now() - checkedAt > 12 * 60 * 60 * 1000;
    // Con el catálogo ya listo no se cambia de versión del plugin para pedir el
    // manifiesto: así abrir la pantalla no suma llamadas al worker al cambiar de versión.
    const staleManifest = manifestStale || (!jrReady() && metaNow.checkedBy !== VERSION);
    if (staleManifest && jrToken() && !s.jrPhase) {
      started.jrChecked = true;
      try {
        await jrStart(jrToken(), { skipVerify: !!(metaNow && Number(metaNow.done) > 0) });
      } catch (e) {
        const code = e && e.code ? e.code : "unavailable";
        note("jr open " + code);
        if (code === "no_catalog") {
          return { state: { view: "home", tab: tab, jrPhase: "maintenance", jrChecked: true, rows: s.rows || [] } };
        }
        // Sin red: el home sigue; la próxima entrada lo reintenta.
      }
    }
    const serverTask = activeServer();
    let loaded;
    try {
      loaded = await loadTab(tab);
    } catch (e) {
      loaded = { rows: s.rows || [] };
    }
    const openState = {
      view: "home", tab: tab, rows: compactRows(loaded.rows || []),
      hero: loaded.hero ? compact(loaded.hero) : s.hero || null,
      heroLangs: loaded.hero ? await heroLangs(loaded.hero) : (s.heroLangs || []),
      server: (await serverTask) || s.server || "",
      loading: false, loaded: true
    };
    for (const k in started) openState[k] = started[k];
    return { state: openState };
  }

  if (name === "tab") {
    const tab = TABS.some((t) => t.value === value) ? value : "inicio";
    let loaded;
    try {
      loaded = await loadTab(tab);
    } catch (e) {
      loaded = { rows: s.rows || [] };
    }
    return {
      state: {
        view: "home", tab: tab, rows: compactRows(loaded.rows || []),
        hero: loaded.hero ? compact(loaded.hero) : null,
        heroLangs: loaded.hero ? await heroLangs(loaded.hero) : [],
        server: s.server || (await activeServer()),
        query: "", searchItems: []
      }
    };
  }

  if (name === "refresh" || name === "retry") {
    // Recargar pide el catálogo de Kinora otra vez, sin esperar el día de caché.
    try { kino.storage.remove(CATALOG_KEY); } catch (e) { /* nada */ }
    catalogCache = null;
    const tab = s.tab || "inicio";
    let loaded;
    try { loaded = await loadTab(tab); }
    catch (e) { loaded = { rows: s.rows || [] }; }
    return {
      state: {
        view: "home",
        rows: compactRows(loaded.rows || []),
        hero: loaded.hero ? compact(loaded.hero) : s.hero || null,
        server: (await activeServer()) || s.server || ""
      },
      toast: "Actualizado"
    };
  }

  if (name === "open_search") {
    // Como MegaVideo: la búsqueda espera a que el catálogo esté completo.
    if (!jrReady() && jrToken()) return { toast: jrImportToast() };
    return { state: { view: "search", query: "", searchItems: [] }, ui: [{ focus: "kinora_q" }] };
  }

  if (name === "search") {
    if (!jrReady() && jrToken()) return { toast: jrImportToast() };
    const q = typeof value === "string" ? value.trim() : "";
    if (!q) return { state: { query: "", searchItems: [] } };
    try {
      const r = await search({ q: q, type: "any", cursor: null });
      const items = [];
      const list = r.items || [];
      for (let i = 0; i < list.length && items.length < 24; i += 1) items.push(compact(list[i]));
      return { state: { query: q, searchItems: items } };
    } catch (e) {
      return { state: { query: q, searchItems: [] }, toast: "No se pudo buscar en el catálogo" };
    }
  }

  if (name === "nav.menu") {
    return { state: { view: "menu" } };
  }

  const navMatch = /^nav\.(.+)$/.exec(name);
  if (navMatch) {
    const target = navMatch[1];
    // Volver desde buscar o el menú conserva lo ya cargado.
    if (target === "home" && s.view && s.view !== "home") {
      return { state: { view: "home", searchItems: [], query: "" } };
    }
    const tab = TABS.some((t) => t.value === target) ? target : "inicio";
    let loaded;
    try { loaded = await loadTab(tab); }
    catch (e) { loaded = { rows: s.rows || [] }; }
    return {
      state: {
        view: "home", tab: tab, rows: compactRows(loaded.rows || []),
        hero: loaded.hero ? compact(loaded.hero) : null,
        heroLangs: loaded.hero ? await heroLangs(loaded.hero) : [],
        server: s.server || (await activeServer()),
        query: "", searchItems: []
      }
    };
  }

  if (name === "open_overflow") {
    return { ui: [{ open: "kinora_overflow" }] };
  }

  return { state: {} };
}

// ---- Panel del reproductor: Reporte de copias ----
// Muestra la copia que suena, cuántas alternativas hay y deja reportarla. El
// umbral y el código secreto viven en el Worker.
let panelContext = null;

function panelCopy(context, list) {
  if (!list || !list.length) return null;
  const label = String((context && context.playing && context.playing.label) || "");
  for (let i = 0; i < list.length; i += 1) {
    if (list[i] && list[i].label === label) return list[i];
  }
  return list[0];
}

function panelCopyText(copy) {
  if (!copy) return "No hay datos de la copia actual.";
  const id = String(copy.id || "").toUpperCase();
  return "ID " + id + (copy.label ? " · " + copy.label : "");
}

function panelReportsText(state, alt) {
  if (!state) return alt > 0 ? "Alternativas: " + alt : "Única copia disponible";
  const n = Number(state.n) || 0;
  if (state.flagged) return "Copia marcada · " + n + " reporte(s)";
  return "Reportes: " + n + " de 3";
}

export async function panel(context) {
  panelContext = context || null;
  const list = jrPanelLoad(context);
  note("panel ref=" + String((context && context.ref) || "") + " title=" + String((context && context.title) || "") + " copias=" + (list ? list.length : 0));
  const copy = panelCopy(context, list);
  const alt = list && list.length > 1 ? list.length - 1 : 0;
  const code = jrCode();
  let res = null;
  try { res = await copiesGet(copy ? [copy.id] : [], code); } catch (e) { res = null; }
  const state = copy && res && res.copies ? res.copies[copy.id] : null;
  const staff = !!(res && res.staff === true);
  const codeText = !code ? "Sin código" : (staff ? "Código activo" : "Código no válido");
  const reasons = COPY_REASONS.map(function (r) { return { value: r.value, label: r.label }; });
  return {
    title: "Reporte de copias",
    accent: "#4EA8DE",
    elements: [
      { type: "section", title: "Copia actual", text: "La copia que se reproduce ahora mismo." },
      { type: "status", key: "copy_status", text: panelCopyText(copy) },
      { type: "status", key: "alt_status", text: alt > 0 ? alt + " copia(s) alternativa(s) disponibles" : "Es la única copia disponible" },
      { type: "status", key: "report_status", text: panelReportsText(state, alt) },
      { type: "select", key: "reason", label: "Motivo del reporte", options: reasons, hint: "Con 3 reportes la copia se usa solo si no hay otra." },
      { type: "button", key: "report", label: "Reportar copia", confirm: "¿Reportar la copia que se reproduce?" },
      { type: "section", title: "Ajustes", text: "Acerca de y versión" },
      { type: "text", text: "Kinora es gratis. Los servidores los mantiene JuandreXter. Versión " + VERSION + "." },
      { type: "text-input", key: "code", label: "Código secreto", hint: "Un código que active funciones irrelevantes para usuarios normales.", placeholder: "Código" },
      { type: "button", key: "save_code", label: "Guardar código" },
      { type: "status", key: "code_status", text: codeText }
    ]
  };
}

export async function panelAction(event, ctx) {
  const key = String((event && event.key) || "");
  const values = (event && event.values) || {};
  const context = ctx || panelContext || {};
  const list = jrPanelLoad(context);
  const copy = panelCopy(context, list);

  if (key === "report") {
    if (!copy) return { message: "No se pudo leer la copia actual." };
    const reason = String(values.reason || "");
    let known = false;
    for (let i = 0; i < COPY_REASONS.length; i += 1) {
      if (COPY_REASONS[i].value === reason) known = true;
    }
    if (!known) return { message: "Elige un motivo del reporte." };
    const res = await copiesReport(copy.id, reason);
    if (!res || res.ok !== true) return { message: "No se pudo enviar el reporte. Revisa la conexión." };
    const flagAt = Number(res.flagAt) || 3;
    const count = Number(res.count) || 0;
    const text = res.flagged ? "Copia marcada · " + count + " reporte(s)" : "Reportes: " + count + " de " + flagAt;
    // La copia marcada no se vuelve a abrir: se olvida el resolutor guardado.
    if (res.flagged) streamCache.clear();
    const other = !!(list && list.length > 1);
    let message = res.instant ? "Copia marcada al instante." : (res.flagged ? "Copia marcada." : "Reporte enviado.");
    if (res.flagged && other) message += " Al abrir el título otra vez se usa la segunda copia.";
    return {
      message: message,
      patch: { report_status: { type: "status", text: text } }
    };
  }

  if (key === "save_code") {
    const code = String(values.code || "").trim();
    if (!code) return { message: "Escribe un código." };
    const res = await copiesGet([], code);
    if (res && res.staff === true) {
      try { kino.storage.set(JR_CODE, code); } catch (e) { /* sin espacio */ }
      return { message: "Código activo.", patch: { code_status: { type: "status", text: "Código activo" } } };
    }
    return { message: "Código no válido.", patch: { code_status: { type: "status", text: "Código no válido" } } };
  }

  return null;
}
