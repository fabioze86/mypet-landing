/**
 * Auditoria da loja própria contra a loja atual (MKX).
 *
 * Responde, com números, se dá para trocar a MKX pela loja do monorepo sem perder
 * tráfego orgânico, velocidade e qualidade. Roda contra qualquer ambiente
 * (dev local, `next start`, preview da Vercel ou produção).
 *
 * Uso:
 *   pnpm auditoria:loja                                   # loja nova em localhost:4107, MKX em produção
 *   pnpm auditoria:loja --nova https://preview.vercel.app # contra um preview
 *   pnpm auditoria:loja --codigo                          # também roda tsc, testes e lint do app
 *   pnpm auditoria:loja --lighthouse                      # também roda o Lighthouse (mobile) nas duas lojas
 *   pnpm auditoria:loja --max-paginas 800                 # rastreia mais páginas da MKX
 *   pnpm auditoria:loja --pausa-mkx 1500                  # mais devagar na MKX (ela bloqueia o IP com 403)
 *
 * Saída: .auditoria/<data>/relatorio.md e dados.json (pasta fora do git).
 *
 * O que mede:
 *   1. Código     tsc, vitest e eslint do app (com --codigo)
 *   2. Rastreio   descobre as URLs públicas da MKX navegando pelos links (a MKX não tem sitemap)
 *   3. Paridade   cada URL da MKX na loja nova: 200, 301/308 para 200, ou perdida (404)
 *   4. SEO        por tipo de página, nas duas lojas: title, description, canonical, H1,
 *                 JSON-LD (Product com preço, BreadcrumbList), Open Graph, imagens sem alt
 *   5. Peso       TTFB, HTML e JavaScript baixados por página
 *   6. Robôs      robots.txt e sitemap.xml
 *   7. Lighthouse nota de performance, SEO e acessibilidade (com --lighthouse)
 *
 * Na loja nova, as páginas são pedidas como Googlebot: é o que o Google vê (a loja nova entrega o
 * metadata no <head> só para robôs, ver htmlLimitedBots no next.config.ts do app).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

// ---------- argumentos ----------
const args = process.argv.slice(2);
const arg = (nome: string, padrao: string) => {
  const i = args.indexOf(`--${nome}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : padrao;
};
const flag = (nome: string) => args.includes(`--${nome}`);

const NOVA = arg("nova", "http://localhost:4107").replace(/\/$/, "");
const MKX = arg("mkx", "https://www.distribuidorapetshop.com.br").replace(/\/$/, "");
const MAX_PAGINAS = Number(arg("max-paginas", "400"));
const CONCORRENCIA = Number(arg("concorrencia", "6"));
const APP = arg("app", "apps/distribuidorapetshop");
const RAIZ = process.cwd(); // pnpm roda os scripts na raiz do monorepo
const DATA = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const SAIDA = resolve(RAIZ, arg("saida", join(".auditoria", DATA)));

const UA_NAVEGADOR = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
// A MKX bloqueia o IP (403) quando recebe muitos pedidos seguidos, e um "Googlebot" fora da rede do Google
// piora isso. Nela: navegador comum, poucos pedidos por vez e pausa entre eles.
const CONCORRENCIA_MKX = Number(arg("concorrencia-mkx", "2"));
const PAUSA_MKX_MS = Number(arg("pausa-mkx", "400"));
const dormir = (t: number) => new Promise((r) => setTimeout(r, t));
let mkxBloqueou = false;
const UA_GOOGLEBOT = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

// ---------- utilidades ----------
type Resposta = { status: number; ttfbMs: number; totalMs: number; html: string; bytes: number; location: string | null; erro?: string };

async function pedir(url: string, redirect: "manual" | "follow" = "manual", timeoutMs = 60_000): Promise<Resposta> {
  const daMkx = url.startsWith(MKX);
  if (daMkx) await dormir(PAUSA_MKX_MS);
  const t0 = performance.now();
  try {
    const r = await fetch(url, { redirect, headers: { "user-agent": daMkx ? UA_NAVEGADOR : UA_GOOGLEBOT, accept: "text/html,*/*" }, signal: AbortSignal.timeout(timeoutMs) });
    const ttfbMs = performance.now() - t0;
    if (daMkx && (r.status === 403 || r.status === 429)) mkxBloqueou = true;
    const buf = Buffer.from(await r.arrayBuffer());
    return { status: r.status, ttfbMs, totalMs: performance.now() - t0, html: buf.toString("utf8"), bytes: buf.length, location: r.headers.get("location") };
  } catch (e) {
    return { status: 0, ttfbMs: 0, totalMs: performance.now() - t0, html: "", bytes: 0, location: null, erro: String((e as Error).message ?? e) };
  }
}

async function emLotes<T, R>(itens: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const saida: R[] = new Array(itens.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, async () => {
    while (i < itens.length) { const k = i++; saida[k] = await fn(itens[k]); }
  }));
  return saida;
}

const semBarra = (p: string) => p.replace(/\/+$/, "") || "/";
const kb = (b: number) => `${(b / 1024).toFixed(0)} KB`;
const ms = (x: number) => `${Math.round(x)} ms`;
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : "—");
const decod = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

// ---------- 1. código ----------
type Etapa = { nome: string; ok: boolean; resumo: string; ms: number };

function rodar(nome: string, cmd: string, cwd: string, resumir: (saida: string) => string): Etapa {
  console.log(`  · ${nome}…`);
  const t0 = Date.now();
  const r = spawnSync(cmd, { cwd, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const saida = `${r.stdout ?? ""}\n${r.stderr ?? ""}`;
  return { nome, ok: r.status === 0, resumo: resumir(saida), ms: Date.now() - t0 };
}

function auditarCodigo(): Etapa[] {
  const app = join(RAIZ, APP);
  return [
    rodar("TypeScript (tsc --noEmit)", "pnpm exec tsc --noEmit -p .", app, (s) => {
      const n = (s.match(/error TS\d+/g) ?? []).length;
      return n ? `${n} erro(s) de tipo` : "sem erros de tipo";
    }),
    rodar("Testes (vitest)", "pnpm exec vitest run", app, (s) => {
      const limpo = s.replace(/\x1b\[[0-9;]*m/g, "");
      return (limpo.match(/Tests\s+[^\n]+/)?.[0] ?? "sem resumo").trim();
    }),
    rodar("Lint (eslint)", `pnpm exec eslint ${APP}`, RAIZ, (s) => {
      const m = s.match(/(\d+) problems? \((\d+) errors?, (\d+) warnings?\)/);
      return m ? `${m[2]} erro(s), ${m[3]} aviso(s)` : "sem problemas";
    }),
  ];
}

// ---------- 2. rastreio da MKX ----------
const IGNORAR = /\.(png|jpe?g|gif|webp|svg|ico|css|js|pdf|xml|txt|woff2?)(\?|$)|^\/(carrinho|checkout|minha-conta|esqueci|login|cadastro|api|img|busca)|[?#]/i;

function linksInternos(html: string, origem: string): string[] {
  const host = new URL(origem).host;
  const saida = new Set<string>();
  for (const m of html.matchAll(/href="([^"]+)"/g)) {
    let h = decod(m[1]);
    try {
      const u = new URL(h, origem);
      if (u.host !== host) continue;
      h = u.pathname;
    } catch { continue; }
    if (!IGNORAR.test(h)) saida.add(h);
  }
  return [...saida];
}

async function rastrear(base: string, max: number) {
  const vistos = new Map<string, number>();
  const fila = ["/"];
  while (fila.length && vistos.size < max && !mkxBloqueou) {
    const lote = fila.splice(0, CONCORRENCIA_MKX * 2).filter((p) => !vistos.has(semBarra(p)));
    const resps = await emLotes(lote, CONCORRENCIA_MKX, async (p) => ({ p, r: await pedir(base + p, "follow", 30_000) }));
    for (const { p, r } of resps) {
      if (vistos.size >= max) break;
      vistos.set(semBarra(p), r.status);
      if (r.status === 200) for (const l of linksInternos(r.html, base)) if (!vistos.has(semBarra(l)) && !fila.some((f) => semBarra(f) === semBarra(l))) fila.push(l);
    }
    process.stdout.write(`\r  · ${vistos.size} páginas da MKX rastreadas, ${fila.length} na fila   `);
  }
  process.stdout.write("\n");
  return { urls: [...vistos.entries()].filter(([, s]) => s === 200).map(([p]) => p), naoRastreadas: fila.length, total: vistos.size };
}

// ---------- 3. paridade de URL ----------
type Destino = { antiga: string; resultado: "200" | "redireciona" | "perdida" | "erro"; cadeia: string[]; statusFinal: number };

async function destinoNaNova(caminho: string): Promise<Destino> {
  const cadeia: string[] = [];
  let url = NOVA + (caminho === "/" ? "/" : `${caminho}/`); // como a MKX publica (barra final)
  for (let saltos = 0; saltos < 5; saltos++) {
    const r = await pedir(url, "manual", 60_000);
    cadeia.push(`${r.status}`);
    if (r.status === 0) return { antiga: caminho, resultado: "erro", cadeia, statusFinal: 0 };
    if (r.status >= 300 && r.status < 400 && r.location) { url = new URL(r.location, url).toString(); continue; }
    // A barra final sempre gera um 308 técnico; ele não conta como "redireciona" se cai na mesma página.
    const soBarra = cadeia.length === 2 && cadeia[0] === "308" && semBarra(new URL(url).pathname) === semBarra(caminho);
    const resultado = r.status === 200 ? (cadeia.length === 1 || soBarra ? "200" : "redireciona") : "perdida";
    return { antiga: caminho, resultado, cadeia, statusFinal: r.status };
  }
  return { antiga: caminho, resultado: "erro", cadeia, statusFinal: 0 };
}

// ---------- 4/5. SEO e peso por página ----------
type Seo = {
  url: string; status: number; ttfbMs: number; htmlBytes: number; jsBytes: number; scripts: number;
  title: string; titleNoHead: boolean; description: string; canonical: string; robots: string; lang: string;
  h1: number; jsonLd: string[]; produtoComPreco: boolean; breadcrumb: boolean; ogImage: boolean;
  imagens: number; semAlt: number; lazy: number; textoKB: number;
};

const cacheJs = new Map<string, number>();
async function pesoJs(html: string, base: string): Promise<{ bytes: number; scripts: number }> {
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => new URL(decod(m[1]), base).toString());
  const tamanhos = await emLotes(srcs, CONCORRENCIA, async (s) => {
    if (!cacheJs.has(s)) cacheJs.set(s, (await pedir(s, "follow", 30_000)).bytes);
    return cacheJs.get(s)!;
  });
  const inline = [...html.matchAll(/<script(?![^>]+src=)[^>]*>([\s\S]*?)<\/script>/g)].reduce((a, m) => a + m[1].length, 0);
  return { bytes: tamanhos.reduce((a, b) => a + b, 0) + inline, scripts: srcs.length };
}

async function seoDe(url: string): Promise<Seo> {
  const r = await pedir(url, "follow");
  const h = r.html;
  const head = h.split(/<\/head>/i)[0] ?? "";
  const meta = (nome: string) => decod(h.match(new RegExp(`<meta[^>]+(?:name|property)="${nome}"[^>]+content="([^"]*)"`, "i"))?.[1] ?? h.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:name|property)="${nome}"`, "i"))?.[1] ?? "");
  const blocos = [...h.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const tipos = new Set<string>();
  let produtoComPreco = false;
  for (const b of blocos) {
    for (const t of b.matchAll(/"@type"\s*:\s*"([^"]+)"/g)) tipos.add(t[1]);
    if (/"@type"\s*:\s*"(Product|ProductGroup)"/.test(b) && /"price"\s*:\s*"?\d/.test(b)) produtoComPreco = true;
  }
  const imgs = [...h.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  const js = await pesoJs(h, url);
  const texto = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/\s+/g, " ");
  return {
    url, status: r.status, ttfbMs: r.ttfbMs, htmlBytes: r.bytes, jsBytes: js.bytes, scripts: js.scripts,
    title: decod(h.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? ""), titleNoHead: /<title/i.test(head),
    description: meta("description"),
    canonical: decod(h.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i)?.[1] ?? h.match(/<link[^>]+href="([^"]*)"[^>]+rel="canonical"/i)?.[1] ?? ""),
    robots: meta("robots"), lang: h.match(/<html[^>]+lang="([^"]+)"/i)?.[1] ?? "",
    h1: (h.match(/<h1\b/gi) ?? []).length, jsonLd: [...tipos], produtoComPreco, breadcrumb: tipos.has("BreadcrumbList"),
    ogImage: Boolean(meta("og:image")), imagens: imgs.length,
    semAlt: imgs.filter((i) => !/\balt="[^"]+"/.test(i)).length, lazy: imgs.filter((i) => /loading="lazy"/.test(i)).length,
    textoKB: texto.length / 1024,
  };
}

const INSTITUCIONAL = /^\/(novo-cadastro|politica|termos|fale-conosco|quem-somos|sobre|ofertas|formas-de|trocas|duvidas|faq|atendimento|meus-pedidos|central)/i;

/** Classifica uma URL da MKX pelo formato: 1 segmento = marca/categoria/produto solto, 2 = subcategoria, 3 = produto. */
function amostrar(urls: string[]) {
  const seg = (u: string) => u.split("/").filter(Boolean).length;
  return {
    home: ["/"],
    categoria: urls.filter((u) => seg(u) === 1 && !INSTITUCIONAL.test(u)).slice(0, 4),
    subcategoria: urls.filter((u) => seg(u) === 2).slice(0, 4),
    produto: urls.filter((u) => seg(u) >= 3).slice(0, 6),
  };
}

/** Na loja nova, os caminhos vêm dos links que ela mesma publica (home e sitemap). */
async function amostrarNova(sitemapUrls: string[]) {
  const caminhos = sitemapUrls.map((u) => { try { return new URL(u).pathname; } catch { return u; } });
  const home = await pedir(`${NOVA}/`, "follow");
  const daHome = linksInternos(home.html, NOVA);
  const todos = [...new Set([...caminhos, ...daHome])];
  return {
    home: ["/"],
    categoria: todos.filter((u) => !u.endsWith("/p") && !u.startsWith("/politicas") && u !== "/").slice(0, 6),
    produto: todos.filter((u) => u.endsWith("/p")).slice(0, 6),
    naoEncontrada: ["/pagina-que-nao-existe-xyz"],
  };
}

// ---------- 6. robôs ----------
async function robos(base: string) {
  let robots = await pedir(`${base}/robots.txt`, "follow", 30_000);
  if (robots.status === 0) robots = await pedir(`${base}/robots.txt`, "follow", 60_000);
  const sm = await pedir(`${base}/sitemap.xml`, "follow", 120_000);
  const locs = [...sm.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  return { robotsStatus: robots.status, robots: robots.status === 200 ? robots.html.slice(0, 600) : "", sitemapStatus: sm.status, sitemapUrls: locs };
}

// ---------- 7. lighthouse ----------
type Notas = { url: string; performance: number | null; seo: number | null; acessibilidade: number | null; boasPraticas: number | null; lcpMs: number | null; cls: number | null; tbtMs: number | null; erro?: string };

function lighthouse(url: string): Notas {
  console.log(`  · Lighthouse ${url}`);
  const arq = join(SAIDA, `lh-${url.replace(/[^a-z0-9]+/gi, "_").slice(0, 80)}.json`);
  const r = spawnSync(`npx -y lighthouse@12 "${url}" --quiet --output=json --output-path="${arq}" --only-categories=performance,seo,accessibility,best-practices --chrome-flags="--headless=new --no-sandbox"`, { shell: true, encoding: "utf8", timeout: 420_000 });
  try {
    const j = JSON.parse(readFileSync(arq, "utf8"));
    const n = (k: string) => (j.categories[k]?.score == null ? null : Math.round(j.categories[k].score * 100));
    const a = (k: string) => j.audits[k]?.numericValue ?? null;
    return { url, performance: n("performance"), seo: n("seo"), acessibilidade: n("accessibility"), boasPraticas: n("best-practices"), lcpMs: a("largest-contentful-paint"), cls: a("cumulative-layout-shift"), tbtMs: a("total-blocking-time") };
  } catch {
    return { url, performance: null, seo: null, acessibilidade: null, boasPraticas: null, lcpMs: null, cls: null, tbtMs: null, erro: (r.stderr || r.error?.message || "falhou").slice(0, 300) };
  }
}

// ---------- relatório ----------
function tabelaSeo(titulo: string, linhas: Seo[]) {
  if (!linhas.length) return `### ${titulo}\n\n_Sem páginas desse tipo._\n`;
  const cab = "| URL | Status | TTFB | HTML | JS (sem gzip) | Title (no head?) | Descr. | Canonical | H1 | JSON-LD | Preço no LD | Breadcrumb | og:image | Imgs sem alt | Texto |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|";
  const l = linhas.map((s) => {
    const path = s.url.replace(/^https?:\/\/[^/]+/, "") || "/";
    return `| ${path} | ${s.status} | ${ms(s.ttfbMs)} | ${kb(s.htmlBytes)} | ${kb(s.jsBytes)} | ${s.title ? `${s.title.length} car. ${s.titleNoHead ? "✓" : "✗ fora do head"}` : "✗"} | ${s.description ? `${s.description.length} car.` : "✗"} | ${s.canonical ? "✓" : "✗"} | ${s.h1} | ${s.jsonLd.join(", ") || "—"} | ${s.produtoComPreco ? "✓" : "—"} | ${s.breadcrumb ? "✓" : "✗"} | ${s.ogImage ? "✓" : "✗"} | ${s.semAlt}/${s.imagens} | ${s.textoKB.toFixed(1)} KB |`;
  });
  return `### ${titulo}\n\n${cab}\n${l.join("\n")}\n`;
}

const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function resumoPeso(nome: string, linhas: Seo[]) {
  const ok = linhas.filter((s) => s.status === 200);
  return `| ${nome} | ${ok.length} | ${ms(media(ok.map((s) => s.ttfbMs)))} | ${kb(media(ok.map((s) => s.htmlBytes)))} | ${kb(media(ok.map((s) => s.jsBytes)))} | ${pct(ok.filter((s) => s.canonical).length, ok.length)} | ${pct(ok.filter((s) => s.description).length, ok.length)} | ${pct(ok.filter((s) => s.h1 === 1).length, ok.length)} |`;
}

// ---------- principal ----------
async function main() {
  mkdirSync(SAIDA, { recursive: true });
  console.log(`Auditoria: nova=${NOVA}  mkx=${MKX}\nSaída: ${SAIDA}\n`);

  // A loja nova responde? (em dev, a 1ª página compila e demora)
  const ping = await pedir(`${NOVA}/`, "follow", 180_000);
  if (ping.status !== 200) console.warn(`  ! loja nova respondeu ${ping.status || ping.erro} em ${NOVA}/`);
  const emDev = /webpack-hmr|__nextjs_original-stack-frame|react-refresh|next-devtools/i.test(ping.html);

  let codigo: Etapa[] = [];
  if (flag("codigo")) { console.log("1. Código"); codigo = auditarCodigo(); }

  console.log("2. Robôs e sitemap");
  const [robNova, robMkx] = await Promise.all([robos(NOVA), robos(MKX)]);

  console.log("3. Rastreio da MKX");
  const rast = await rastrear(MKX, MAX_PAGINAS);

  console.log(`4. Paridade de URL (${rast.urls.length} URLs da MKX na loja nova)`);
  let feitos = 0;
  const destinos = await emLotes(rast.urls, CONCORRENCIA, async (u) => {
    const d = await destinoNaNova(u);
    process.stdout.write(`\r  · ${++feitos}/${rast.urls.length}   `);
    return d;
  });
  process.stdout.write("\n");

  console.log("5. SEO e peso por tipo de página");
  const amMkx = amostrar(rast.urls);
  const amNova = await amostrarNova(robNova.sitemapUrls);
  const seoMkx: Record<string, Seo[]> = {};
  const seoNova: Record<string, Seo[]> = {};
  for (const [tipo, lista] of Object.entries(amMkx)) seoMkx[tipo] = await emLotes(lista, 1, (p) => seoDe(MKX + p));
  for (const [tipo, lista] of Object.entries(amNova)) seoNova[tipo] = await emLotes(lista, 2, (p) => seoDe(NOVA + p));

  let notas: Notas[] = [];
  if (flag("lighthouse")) {
    console.log("6. Lighthouse (mobile)");
    const alvos = [...new Set([!mkxBloqueou && MKX + "/", !mkxBloqueou && amMkx.produto[0] && MKX + amMkx.produto[0], NOVA + "/", amNova.produto[0] && NOVA + amNova.produto[0]].filter(Boolean) as string[])];
    notas = alvos.map(lighthouse);
  }

  // ---------- montagem ----------
  const cont = (r: Destino["resultado"]) => destinos.filter((d) => d.resultado === r).length;
  const perdidas = destinos.filter((d) => d.resultado === "perdida" || d.resultado === "erro");
  const prodMkx = rast.urls.filter((u) => u.split("/").filter(Boolean).length >= 3);
  const prodPerdidos = perdidas.filter((d) => d.antiga.split("/").filter(Boolean).length >= 3).length;

  const alertas: string[] = [];
  if (mkxBloqueou) alertas.push("**A MKX bloqueou este IP (403/429)** durante a auditoria: os números da MKX estão incompletos. Espere algumas horas e rode de novo com `--max-paginas` menor ou `--pausa-mkx 1500`.");
  if (emDev) alertas.push("A loja nova está rodando em **modo dev**: TTFB e peso de JS não valem como medida. Rode `pnpm --filter distribuidorapetshop build && pnpm --filter distribuidorapetshop start -p 4117` e passe `--nova http://localhost:4117`, ou use o preview da Vercel.");
  if (robNova.sitemapUrls.filter((u) => u.endsWith("/p")).length === 0) alertas.push("O sitemap da loja nova **não lista nenhum produto**: o catálogo está vazio neste ambiente (falta `SUPABASE_SERVICE_ROLE_KEY`?). Paridade e SEO de produto ficam sem valor até isso ser resolvido.");
  if (perdidas.length) alertas.push(`**${perdidas.length} de ${destinos.length} URLs da MKX (${pct(perdidas.length, destinos.length)}) dariam 404 na loja nova**, ${prodPerdidos} delas de produto. Sem 301, o Google descarta essas páginas e o tráfego delas some.`);
  if (robMkx.sitemapStatus !== 200) alertas.push(`A MKX não publica sitemap (status ${robMkx.sitemapStatus}): a lista de URLs antigas veio do rastreio e pode estar incompleta. Exportar as páginas com cliques do Google Search Console antes da troca.`);
  if (rast.naoRastreadas > 0) alertas.push(`O rastreio parou em ${MAX_PAGINAS} páginas com ${rast.naoRastreadas} na fila: rode com \`--max-paginas\` maior para cobrir a loja inteira.`);

  const md = `# Auditoria da loja própria × MKX

- Data: ${new Date().toLocaleString("pt-BR")}
- Loja nova: ${NOVA}${emDev ? " (modo dev)" : ""}
- MKX: ${MKX}
- Páginas pedidas como Googlebot (smartphone)

## Alertas

${alertas.length ? alertas.map((a) => `- ${a}`).join("\n") : "- Nenhum."}

${codigo.length ? `## 1. Código do app (${APP})\n\n| Etapa | Resultado | Tempo |\n|---|---|---|\n${codigo.map((e) => `| ${e.nome} | ${e.ok ? "✓" : "✗"} ${e.resumo} | ${(e.ms / 1000).toFixed(0)} s |`).join("\n")}\n` : "## 1. Código\n\n_Rode com `--codigo` para incluir tsc, testes e lint._\n"}
## 2. Robôs e sitemap

| | robots.txt | sitemap.xml | URLs no sitemap | Produtos no sitemap |
|---|---|---|---|---|
| MKX | ${robMkx.robotsStatus} | ${robMkx.sitemapStatus} | ${robMkx.sitemapUrls.length} | — |
| Loja nova | ${robNova.robotsStatus} | ${robNova.sitemapStatus} | ${robNova.sitemapUrls.length} | ${robNova.sitemapUrls.filter((u) => u.endsWith("/p")).length} |

## 3. Paridade de URL (o que acontece com cada URL da MKX na loja nova)

Rastreadas na MKX: ${rast.total} páginas, ${rast.urls.length} com status 200 (${prodMkx.length} com formato de produto).

| Resultado | URLs | % |
|---|---|---|
| 200 no mesmo endereço | ${cont("200")} | ${pct(cont("200"), destinos.length)} |
| Redireciona (301/308) para página que existe | ${cont("redireciona")} | ${pct(cont("redireciona"), destinos.length)} |
| **Perdida (404 ou outro erro)** | ${perdidas.length} | ${pct(perdidas.length, destinos.length)} |

${perdidas.length ? `<details><summary>URLs perdidas (${perdidas.length})</summary>\n\n${perdidas.map((d) => `- \`${d.antiga}\` → ${d.cadeia.join(" → ")}`).join("\n")}\n\n</details>\n` : ""}
## 4. SEO e peso: médias por loja

| Loja | Páginas 200 | TTFB médio | HTML médio | JS médio (sem gzip) | Com canonical | Com description | Com 1 H1 |
|---|---|---|---|---|---|---|---|
${resumoPeso("MKX", Object.values(seoMkx).flat())}
${resumoPeso("Loja nova", Object.entries(seoNova).filter(([t]) => t !== "naoEncontrada").flatMap(([, v]) => v))}

Página inexistente na loja nova: status ${seoNova.naoEncontrada?.[0]?.status ?? "—"} (o certo é 404).

## 5. Detalhe por tipo de página

#### MKX
${Object.entries(seoMkx).map(([t, v]) => tabelaSeo(`MKX · ${t}`, v)).join("\n")}
#### Loja nova
${Object.entries(seoNova).map(([t, v]) => tabelaSeo(`Loja nova · ${t}`, v)).join("\n")}
${notas.length ? `## 6. Lighthouse (mobile)\n\n| URL | Performance | SEO | Acessib. | Boas práticas | LCP | CLS | TBT |\n|---|---|---|---|---|---|---|---|\n${notas.map((n) => n.erro ? `| ${n.url} | erro: ${n.erro.replace(/\n/g, " ").slice(0, 120)} |||||||` : `| ${n.url} | ${n.performance} | ${n.seo} | ${n.acessibilidade} | ${n.boasPraticas} | ${n.lcpMs ? ms(n.lcpMs) : "—"} | ${n.cls?.toFixed(3) ?? "—"} | ${n.tbtMs ? ms(n.tbtMs) : "—"} |`).join("\n")}\n` : "## 6. Lighthouse\n\n_Rode com `--lighthouse` para medir performance real (mobile)._\n"}
`;

  writeFileSync(join(SAIDA, "relatorio.md"), md);
  writeFileSync(join(SAIDA, "dados.json"), JSON.stringify({ NOVA, MKX, emDev, codigo, robNova: { ...robNova, robots: undefined }, robMkx: { ...robMkx, robots: undefined }, rastreio: rast, destinos, seoMkx, seoNova, notas }, null, 2));
  console.log(`\nRelatório: ${join(SAIDA, "relatorio.md")}`);
  if (alertas.length) console.log(`\nAlertas:\n${alertas.map((a) => ` - ${a.replace(/\*\*/g, "")}`).join("\n")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
