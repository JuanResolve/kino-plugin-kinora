// Prueba online contra la API real de Kinora. No se usa en CI (requiere red).
// Uso: node test/online-check.mjs
import { spawnSync } from "node:child_process";
import { rmSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import http from "node:http";
import { rewritePlaylist } from "../worker/proxy.js";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const run = (args, extra = {}) => {
  const ordered = args[0] && args[0].startsWith("--") ? args : [".", ...args];
  const r = spawnSync(process.execPath, ["sdk/run.mjs", ...ordered], {
    cwd: root, encoding: "utf8", maxBuffer: 40 * 1024 * 1024, ...extra
  });
  const stderr = r.stderr || "";
  const dropped = stderr.split("\n").filter((l) => /dropped|advertencia|warning|ignorad/i.test(l));
  let out = null;
  try { out = JSON.parse(r.stdout); } catch (e) { out = r.stdout.slice(0, 300); }
  return { status: r.status, out, dropped, stderr };
};

const checks = [];
const check = (name, fn) => checks.push([name, fn]);
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

const TEST_TOKEN = "TU_TOKEN_AQUI";
const store = root.replace(/\/$/, "") + "/.kino-storage.json";
const setCredential = () => writeFileSync(store, JSON.stringify({ credential: TEST_TOKEN }));
setCredential();

check("activacion con vault y retardo de 3s", () => {
  try {
    setCredential();
    rmSync(store, { force: true });
    const locked = run(["screen"]);
    ok(locked.out.type === "scaffold" && JSON.stringify(locked.out).includes("kinora_activate_btn"),
      "sin pantalla de activacion");
    const resolveLocked = run(["resolve", "movie:438631"]);
    ok(resolveLocked.status !== 0 && /auth_required/.test(resolveLocked.stderr),
      "el resolve funciono sin activar");
    const started = Date.now();
    const activated = run(["screenEvent", "activate"], {
      env: { ...process.env, KINO_VAULT_SECRET: JSON.stringify({ token: TEST_TOKEN }) }
    });
    const elapsed = Date.now() - started;
    ok(elapsed >= 2900, "el retardo fue de solo " + elapsed + " ms");
    ok(activated.out.state && !activated.out.state.error, "activacion fallo: " + (activated.out.state && activated.out.state.error));
    ok(existsSync(store) && JSON.parse(readFileSync(store, "utf8")).credential === TEST_TOKEN,
      "credencial no guardada");
    return "activado en " + elapsed + " ms";
  } finally {
    setCredential();
  }
});

check("search dune", () => {
  const r = run(["search", "dune"]);
  ok(r.status === 0 && r.out && r.out.items.length > 0, "search sin resultados");
  ok(r.out.items[0].tmdb > 0, "sin ids.tmdb");
  ok(r.dropped.length === 0, "Kino descartó nodos: " + r.dropped.join(" | "));
  return r.out.items.length + " resultados";
});

check("sin títulos no estrenados", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const api = async (p) => (await fetch("https://kinora.com.co" + p, {
    headers: { "User-Agent": "Kino/0.9.88 (plugin kinora)" }
  })).json();
  const [h, s, b] = await Promise.all([
    api("/api/home?ui_lang=es-MX"),
    api("/api/search?q=avengers&type=all&audio=all&batch=1"),
    api("/api/browse?media=movie&category=popular&batch=1")
  ]);
  const future = new Set();
  const collect = (arr) => (arr || []).forEach((x) => {
    if (x.date && String(x.date).slice(0, 10) > today) future.add(x.title);
  });
  collect(h.hero);
  (h.rows || []).forEach((r) => collect(r.items));
  collect(s.results);
  collect(b.items);
  ok(future.size > 0, "la API ya no devuelve estrenos futuros (revisar el criterio)");

  const titles = new Set();
  const hh = run(["home"]);
  (hh.out || []).forEach((row) => (row.items || []).forEach((i) => titles.add(i.title)));
  (run(["search", "avengers"]).out.items || []).forEach((i) => titles.add(i.title));
  (run(["browse", "browse|movie|popular"]).out.items || []).forEach((i) => titles.add(i.title));
  const leaked = [...future].filter((t) => titles.has(t));
  ok(leaked.length === 0, "títulos futuros en el catálogo: " + leaked.join(", "));
  return future.size + " estrenos futuros detectados y 0 filtrados";
});

check("home", () => {
  const r = run(["home"]);
  ok(Array.isArray(r.out) && r.out.length >= 4, "home sin filas");
  ok(r.out.every((x) => x.items.length > 0), "fila vacía");
  ok(r.dropped.length === 0, "descartes: " + r.dropped.join(" | "));
  return r.out.length + " filas";
});

check("browse series", () => {
  const r = run(["browse", "browse|tv|popular"]);
  ok(r.out.items.length > 0, "browse vacío");
  ok(r.out.next, "sin cursor de página");
  return r.out.items.length + " ítems, next=" + r.out.next;
});

check("episodes", () => {
  const r = run(["episodes", "tv:90228"]);
  ok(r.out.episodes.length > 0, "sin episodios");
  ok(r.out.episodes[0].ref === "tv:90228:1:1", "ref de episodio malo");
  ok(r.dropped.length === 0, "descartes: " + r.dropped.join(" | "));
  return r.out.episodes.length + " episodios";
});

check("resolve movie + proxy y doblajes", () => {
  const r = run(["resolve", "movie:438631"]);
  ok(r.out.url.startsWith("https://juan-kinora.juandiscordrpc.workers.dev/hls"), "no usa el Worker desplegado");
  ok(r.out.label && /p|HD/.test(r.out.label), "sin calidad en label: " + r.out.label);
  ok(!r.out.signing, "con Worker no debe firmar");
  ok(Array.isArray(r.out.alternatives) && r.out.alternatives.length > 0, "sin doblajes en Servidor");
  return r.out.label + " | " + r.out.alternatives.map((a) => a.label).join(", ");
});

check("retry firma el stream con la cookie", async () => {
  const r = run(["--config", "proxyUrl=off", "--retry", "expired:1:403", ".", "resolve", "movie:438631"]);
  ok(r.out.signing === true, "el reintento no pidió firma por petición");
  ok(r.out.signContext && r.out.signContext.includes("kinora_media="), "signContext sin cookie");
  const res = await fetch(r.out.url, {
    headers: { "User-Agent": "Kino/0.9.88 (plugin kinora)", Cookie: r.out.headers.Cookie }
  });
  ok(res.status === 200, "el máster firmado da " + res.status);
  return "signing + signContext con cookie, máster 200";
});

check("worker propaga token y cookie a variantes", () => {
  const out = rewritePlaylist(
    '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\n/api/hls?u=abc&e=0\n',
    "kinora_media=abc", "test-token"
  );
  ok(!out.includes("/api/hls"), "no reescribió la ruta");
  ok(out.includes("t=test-token"), "la variante no lleva el token");
  ok(out.includes("ck="), "la variante no lleva la cookie");
  return "t y ck en cada variante";
});

check("worker HLS inyecta la cookie", async () => {
  const stream = run(["--config", "proxyUrl=off", ".", "resolve", "movie:438631"]).out;
  const ck = stream.headers && stream.headers.Cookie;
  ok(!!ck, "sin cookie para el worker");
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    const cookie = u.searchParams.get("ck");
    u.searchParams.delete("ck");
    if (!cookie) { res.writeHead(400); return res.end("no ck"); }
    const target = new URL("https://kinora.com.co/api/hls");
    for (const [k, v] of u.searchParams) target.searchParams.set(k, v);
    try {
      const r = await fetch(target, { headers: { Cookie: cookie, "User-Agent": "Kino/0.9.88 (plugin kinora)" } });
      res.writeHead(r.status, { "content-type": r.headers.get("content-type") || "application/vnd.apple.mpegurl" });
      res.end(await r.text());
    } catch (e) { res.writeHead(502); res.end(String(e)); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    const port = server.address().port;
    const orig = new URL(stream.url);
    const workerUrl = "http://127.0.0.1:" + port + "/hls" + orig.search + "&ck=" + encodeURIComponent(ck);
    const r = await fetch(workerUrl);
    ok(r.status === 200 && (await r.text()).startsWith("#EXTM3U"), "el worker no devolvió el máster");
    return "máster 200 con cookie inyectada en el servidor";
  } finally {
    server.close();
  }
});

check("resolve en dos reproducciones seguidas", async () => {
  rmSync(new URL("../.kino-cookies.json", import.meta.url), { force: true });
  const first = run(["resolve", "movie:438631"]);
  const second = run(["resolve", "movie:438631"]);
  const probe = async (r) => {
    const headers = { "User-Agent": "Kino/0.9.88 (plugin kinora)" };
    if (r.out.headers && r.out.headers.Cookie) headers.Cookie = r.out.headers.Cookie;
    const res = await fetch(r.out.url, { headers });
    return res.status;
  };
  const s1 = await probe(first);
  const s2 = await probe(second);
  ok(s1 === 200 && s2 === 200, "el máster da " + s1 + " y " + s2 + " (el token no usa la cookie correcta)");
  return "primer stream " + s1 + ", segundo " + s2;
});

check("resolve episodio", () => {
  const r = run(["resolve", "tv:90228:1:1"]);
  ok(r.out.url.indexOf("/hls?") > 0, "URL inválida");
  return r.out.label;
});

check("resolve doblaje concreto", () => {
  const ref = "movie:438631|lang=es-ES|plain";
  const r = run(["resolve", ref]);
  ok(r.out.url.startsWith("https://juan-kinora.juandiscordrpc.workers.dev/hls"), "el doblaje no usa el Worker");
  ok(!r.out.signing, "el doblaje no debe firmarse con Worker");
  return ref + " -> " + r.out.label;
});

check("resolve canal en vivo", () => {
  const r = run(["resolve", "live:redbull-tv"]);
  ok(r.out.url.indexOf("/hls?") > 0, "canal sin stream");
  return r.out.label;
});

check("live categories + channels", () => {
  const cats = run(["live", "categories"]);
  const chans = run(["live", "channels", "deportes"]);
  ok(cats.out.categories.length > 0 && chans.out.items.length > 0, "sin canales");
  ok(chans.out.items.every((c) => c.ref.startsWith("live:")), "canal sin ref");
  return cats.out.categories.length + " categorías, " + chans.out.items.length + " canales";
});

check("subtitles movie", () => {
  const r = run(["subtitles", "tt1160419"]);
  ok(r.out.length > 0, "sin subtítulos");
  ok(r.out[0].url.startsWith("https://kinora.com.co/api/subs/download?file_id="), "URL de subtítulo inválida");
  ok(r.out[0].format === "vtt", "formato no vtt");
  return r.out.length + " pistas, primera " + r.out[0].lang;
});

check("screen (teléfono)", () => {
  const r = run(["screen"]);
  ok(r.out.type === "scaffold" && r.out.appBar.mergeWithKinoBar === true, "barra no compacta");
  const tabs = JSON.stringify(r.out).match(/"value":"(inicio|peliculas|series|tv|novedades)"/g) || [];
  ok(tabs.length >= 5, "sin navbar");
  ok(JSON.stringify(r.out).includes("data:image/png;base64,"), "sin logo");
  return "barra compacta, navbar y logo";
});

check("screen (TV)", () => {
  const r = run(["screen", "--device", "tv"]);
  ok(r.out.type === "scaffold", "pantalla TV inválida");
  return "árbol TV válido";
});

check("screenEvent open / tab / search / novedades", () => {
  setCredential();
  const open = run(["screenEvent", "open"]);
  ok(open.out.state.rows.length > 0, "open no cargó filas");
  ok(open.out.state.whatsNew === true, "changelog no aparece en la primera apertura");
  ok(open.out.state.heroLangs && open.out.state.heroLangs.length > 1, "sin botones de doblaje en el hero");
  const tab = run(["screenEvent", "tab", "peliculas"]);
  ok(tab.out.state.tab === "peliculas" && tab.out.state.rows.length > 0, "cambio de tab falló");
  const search = run(["screenEvent", "search", "", "\"dune\"", "--trigger", "submit"]);
  ok(search.out.state.searchItems.length > 0, "búsqueda en pantalla sin resultados");
  const dismiss = run(["screenEvent", "whats_new_dismiss"]);
  ok(dismiss.out.state.whatsNew === false, "no se guardó el changelog visto");
  const again = run(["screenEvent", "open"]);
  ok(again.out.state.whatsNew === false, "el aviso de novedades vuelve a salir");
  const show = run(["screenEvent", "show_whats_new"]);
  ok(show.out.state.whatsNewOpen === true, "el menú no reabre el changelog");
  return "flujo completo de pantalla y changelog";
});

let failed = 0;
for (const [name, fn] of checks) {
  try {
    const detail = await fn();
    console.log("✓ " + name + " — " + detail);
  } catch (e) {
    failed += 1;
    console.log("✗ " + name + " — " + e.message);
  }
}
console.log("\n" + (checks.length - failed) + "/" + checks.length + " pruebas online correctas");
process.exit(failed ? 1 : 0);
