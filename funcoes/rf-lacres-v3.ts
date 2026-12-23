// rf-lacres v1 (23/12/2026, Renato): foto do lacre da Anjun no grupo de monitoramento -> vinculada a viagem; dossie em PDF no fim.
// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb, LineCapStyle } from "npm:pdf-lib@1.17.1";
// ===== desenho do dossie (A4, preto piano + amarelo ouro, no formato aprovado pelo Renato em 23/12/2026)
const OURO = rgb(0.831, 0.627, 0.09), CINZA = rgb(0.81, 0.81, 0.81), BR = rgb(1, 1, 1), PRETO = rgb(0, 0, 0), CARD = rgb(0.078, 0.078, 0.078), BORDA = rgb(0.43, 0.33, 0.06);
const hhBA = (d) => d ? new Date(Date.parse(d) - 3 * 3600e3).toISOString().slice(11, 16).replace(":", "h") : "--";
const diaBA = (d) => { const s = new Date(Date.parse(d) - 3 * 3600e3).toISOString(); return s.slice(8, 10) + "/" + s.slice(5, 7); };
const limpo = (s) => String(s == null ? "" : s).replace(/[\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\x20-\x7e\u00a0-\u00ff]/g, "");
const semCodigo = (s) => String(s || "").replace(/\s*\([^)]*\)\s*/g, "").trim();
async function desenharDossie(D) {
  // D: { placa, motorista, rota, data, saida, ultima, kmPrev, feitas, total, trilha:[[lat,lng]], emitido, paradas:[{n,nome,local,chegada,saida,lat,lng,fotos:[{titulo,numero,em,bytes,mime,obs}],notas:[{ok,txt}]}] }
  const pdf = await PDFDocument.create();
  pdf.setTitle("Dossiê da viagem " + D.placa + " " + D.data); pdf.setAuthor("RF Logística");
  const F = await pdf.embedFont(StandardFonts.Helvetica), B = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 26; let pg, y;
  const nova = () => { pg = pdf.addPage([W, H]); pg.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PRETO }); y = H - M; };
  const t = (s, x, yy, sz, f, c) => pg.drawText(limpo(s), { x, y: yy, size: sz, font: f || F, color: c || BR });
  const larg = (s, sz, f) => (f || F).widthOfTextAtSize(limpo(s), sz);
  const cabe = (s, sz, f, max) => { s = limpo(s); if (larg(s, sz, f) <= max) return s; while (s.length > 1 && larg(s + "...", sz, f) > max) s = s.slice(0, -1); return s + "..."; };
  const quebra = (s, sz, f, max) => { const o = []; let l = ""; for (const p of limpo(s).split(/\s+/)) { const z = l ? l + " " + p : p; if (larg(z, sz, f) > max && l) { o.push(l); l = p; } else l = z; } if (l) o.push(l); return o; };
  nova();
  t("DOSSIÊ DA VIAGEM", M, y - 20, 22, B, OURO);
  const dir = "RF Logística · " + D.data; t(dir, W - M - larg(dir, 10), y - 34, 10, F, CINZA);
  t(cabe(["Anjun", D.rota, D.placa, D.motorista].filter(Boolean).join(" · "), 12, F, W - 2 * M - larg(dir, 10) - 16), M, y - 38, 12);
  y -= 48; pg.drawRectangle({ x: M, y, width: W - 2 * M, height: 1.6, color: OURO }); y -= 12;
  const k = [["Saída de Feira", D.saida], ["Chegada na última", D.ultima], ["Rota prevista", D.kmPrev], ["Paradas", D.feitas + " de " + D.total]], kw = (W - 2 * M - 24) / 4;
  k.forEach((q, i) => { const x = M + i * (kw + 8); pg.drawRectangle({ x, y: y - 44, width: kw, height: 44, color: CARD }); t(q[0], x + 9, y - 16, 9.5, F, CINZA); t(q[1], x + 9, y - 34, 15, B); }); y -= 54;
  // mapa: escala igual nos dois eixos; rota mais comprida no sentido norte-sul fica deitada (norte a direita)
  const mh = 152, mw = W - 2 * M; pg.drawRectangle({ x: M, y: y - mh, width: mw, height: mh, color: CARD });
  const marcos = D.paradas.filter((p) => p.lat != null), todos = (D.trilha || []).concat(marcos.map((p) => [p.lat, p.lng]));
  if (todos.length > 1) {
    const la0 = todos.reduce((a, p) => a + p[0], 0) / todos.length, cf = Math.cos(la0 * Math.PI / 180);
    const lat = todos.map((p) => p[0]), lng = todos.map((p) => p[1] * cf), dLat = Math.max(...lat) - Math.min(...lat), dLng = Math.max(...lng) - Math.min(...lng), deitado = dLat > dLng;
    const U = (p) => deitado ? [p[0], -p[1] * cf] : [p[1] * cf, p[0]];
    const us = todos.map(U), x0 = Math.min(...us.map((u) => u[0])), x1 = Math.max(...us.map((u) => u[0])), y0 = Math.min(...us.map((u) => u[1])), y1 = Math.max(...us.map((u) => u[1]));
    const iw = mw - 110, ih = mh - 78, es = Math.min(iw / Math.max(x1 - x0, 1e-4), ih / Math.max(y1 - y0, 1e-4));
    const cx = M + mw / 2, cy = y - mh / 2 - 6, XY = (p) => { const u = U(p); return [cx + (u[0] - (x0 + x1) / 2) * es, cy + (u[1] - (y0 + y1) / 2) * es]; };
    t("Percurso feito, pelo rastreador", M + 14, y - 18, 10, F, CINZA);
    const nt = deitado ? "Norte à direita" : "Norte acima"; t(nt, W - M - 14 - larg(nt, 9), y - 18, 9, F, CINZA);
    let ant = null; for (const p of D.trilha || []) { const q = XY(p); if (ant && Math.hypot(q[0] - ant[0], q[1] - ant[1]) < 0.8) continue; if (ant) pg.drawLine({ start: { x: ant[0], y: ant[1] }, end: { x: q[0], y: q[1] }, thickness: 2.2, color: OURO, lineCap: LineCapStyle.Round }); ant = q; }
    const cx2 = [];   // rotulos: tenta abaixo/acima sem bater em outro rotulo ou marcador
    const pos = marcos.map((p) => XY([p.lat, p.lng])); pos.forEach((q) => cx2.push([q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9]));
    const vistos = {};
    marcos.forEach((p, i) => {
      const [x, yy] = pos[i]; pg.drawCircle({ x, y: yy, size: 8, color: OURO, borderColor: PRETO, borderWidth: 1.5 });
      t(String(p.n), x - larg(String(p.n), 9, B) / 2, yy - 3.2, 9, B, PRETO);
      const nm = semCodigo(p.nome).split("/")[0]; if (vistos[nm]) return; vistos[nm] = 1; const lw = larg(nm, 9.5);
      for (const dy of [-20, 13, -32, 25]) { const lx = Math.max(M + 6, Math.min(W - M - 6 - lw, x - lw / 2)), bx = [lx, yy + dy - 2, lx + lw, yy + dy + 8]; if (yy + dy < y - mh + 6 || yy + dy > y - 30) continue; if (cx2.some((c) => bx[0] < c[2] && bx[2] > c[0] && bx[1] < c[3] && bx[3] > c[1])) continue; cx2.push(bx); pg.drawRectangle({ x: lx - 2, y: yy + dy - 2, width: lw + 4, height: 11, color: CARD, opacity: 0.8 }); t(nm, lx, yy + dy, 9.5); break; }
    });
  } else t("Sem posições do rastreador para desenhar o percurso.", M + 14, y - 24, 10, F, CINZA);
  y -= mh + 10;
  const fw = 118, fh = 78;
  for (const p of D.paradas) {
    const tx = M + 48, tmax = W - 2 * M - 48 - 2 * fw - 34, linhas = []; for (const n of p.notas || []) for (const [i, l] of quebra(n.txt, 10, B, tmax - 12).entries()) linhas.push({ l, ok: n.ok, i });
    const ch = Math.max(fh + 40, 62 + (p.local ? 12 : 0) + linhas.length * 13 + 12);
    if (y - ch < M + 2) nova();
    pg.drawRectangle({ x: M, y: y - ch, width: W - 2 * M, height: ch, color: CARD });
    pg.drawCircle({ x: M + 24, y: y - 24, size: 13, color: OURO }); t(String(p.n), M + 24 - larg(String(p.n), 14, B) / 2, y - 29, 14, B, PRETO);
    let l = y - 24; t(cabe(semCodigo(p.nome), 14, B, tmax), tx, l, 14, B); l -= 16;
    if (p.local) { t(cabe(p.local, 9.5, F, tmax), tx, l + 1, 9.5, F, CINZA); l -= 12; }
    t(p.n === 0 ? "Saída " + hhBA(p.saida) : p.chegada ? "Chegada " + hhBA(p.chegada) + (p.saida ? " · Saída " + hhBA(p.saida) : "") : "Sem chegada registrada", tx, l, 11); l -= 15;
    if (p.lat != null) t(Number(p.lat).toFixed(5) + ", " + Number(p.lng).toFixed(5), tx, l, 10.5, F, CINZA); l -= 17;
    for (const z of linhas) { if (z.i === 0) { if (z.ok) { pg.drawLine({ start: { x: tx, y: l + 3.5 }, end: { x: tx + 3, y: l + 0.5 }, thickness: 1.4, color: OURO }); pg.drawLine({ start: { x: tx + 3, y: l + 0.5 }, end: { x: tx + 8.5, y: l + 7 }, thickness: 1.4, color: OURO }); } else t("!", tx + 2, l, 11, B, BR); } t(z.l, tx + 12, l, 10, B, z.ok ? OURO : BR); l -= 13; }
    const fs = p.fotos; for (let i = 0; i < fs.length; i++) {
      const f = fs[i], x = W - M - 12 - (fs.length - i) * fw - (fs.length - 1 - i) * 10, fy = y - 12 - fh; let img = null;
      if (f.bytes) { try { img = /png/i.test(f.mime || "") ? await pdf.embedPng(f.bytes) : await pdf.embedJpg(f.bytes); } catch (_) { try { img = await pdf.embedPng(f.bytes); } catch (_) { img = null; } } }
      if (img) { pg.drawRectangle({ x, y: fy, width: fw, height: fh, color: PRETO }); const e = Math.min(fw / img.width, fh / img.height), iw = img.width * e, ih = img.height * e; pg.drawImage(img, { x: x + (fw - iw) / 2, y: fy + (fh - ih) / 2, width: iw, height: ih }); }
      else { pg.drawRectangle({ x, y: fy, width: fw, height: fh, borderColor: BORDA, borderWidth: 1, borderDashArray: [4, 3] }); const s = f.bytes ? "foto não abriu" : "sem foto"; t(s, x + (fw - larg(s, 9.5)) / 2, fy + fh / 2 - 3, 9.5, F, CINZA); }
      t(f.titulo, x, fy - 12, 10, B); t(f.em ? cabe((f.numero ? "nº " + f.numero : "nº ilegível") + " · " + hhBA(f.em), 9.5, F, fw) : "não enviada", x, fy - 24, 9.5, F, CINZA);
    }
    y -= ch + 8;
  }
  const ps = pdf.getPages(); ps.forEach((p, i) => { pg = p; t("Horários de Brasília. Percurso, chegadas e saídas pelo rastreador; fotos enviadas pelo motorista. Emitido em " + D.emitido + ".", M, 14, 7.5, F, CINZA); const s = (i + 1) + "/" + ps.length; t(s, W - M - larg(s, 7.5), 14, 7.5, F, CINZA); });
  return await pdf.save();
}
// ===== regras (puras, testaveis)
const dkm = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(x))); };
const nLac = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^0+(?=.)/, "");
function difNum(a, b) { if (a === b) return 0; if (Math.abs(a.length - b.length) > 1) return 9; const p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let q = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const o = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = o; } } return p[b.length]; }
// decide "chegada" (lacre que chegou) x "novo" de todas as fotos da viagem; roda de novo a cada foto, entao a ordem de chegada nao importa.
function classificar(fotos, nParadas) {
  const out = new Map(); let ant = null;   // ant: ultimo lacre colocado (saida ou novo)
  for (let i = 0; i <= nParadas; i++) {
    const fs = fotos.filter((f) => f.parada === i).sort((a, b) => String(a.foto_em).localeCompare(String(b.foto_em)) || a.id - b.id);
    if (!fs.length) { if (i > 0) ant = ant ? { ...ant, pulou: true } : null; continue; }
    if (i === 0) { fs.forEach((f, k) => out.set(f.id, { momento: k === fs.length - 1 ? "saida" : "repetida", confere: null })); ant = fs[fs.length - 1]; continue; }
    const pa = ant && ant.numero ? nLac(ant.numero) : "", novoLeg = (f) => /\bnov[oa]\b|sa[ií]da|saindo/i.test(f.legenda || ""), chegLeg = (f) => /cheg|antig|velho/i.test(f.legenda || "");
    let ch = (pa && fs.find((f) => f.numero && nLac(f.numero) === pa)) || fs.find(chegLeg) || null, novo = null;
    if (!ch) { const c = fs.filter((f) => !novoLeg(f)); ch = fs.length > 1 ? (c[0] || null) : (c[0] || null); }
    const resto = fs.filter((f) => f !== ch && !(ch && ch.numero && f.numero && nLac(f.numero) === nLac(ch.numero))); novo = resto.find((f) => novoLeg(f)) || resto[resto.length - 1] || null;
    let conf = null; if (ch && ch.numero && pa && !ant.pulou) { const d = difNum(nLac(ch.numero), pa); conf = d === 0 ? true : d === 1 ? null : false; }
    fs.forEach((f) => out.set(f.id, f === ch ? { momento: "chegada", confere: conf, esperado: ant ? ant.numero || null : null } : f === novo ? { momento: "novo", confere: null } : { momento: "repetida", confere: null }));
    ant = novo || (ant ? { ...ant, pulou: true } : null);
  }
  return out;
}
// em que parada a foto foi tirada: 0 = saida; i = pontos[i-1]
function paradaDaFoto(tv, pos, quando) {
  const ps = tv.pontos || []; let melhor = null;
  if (pos) { ps.forEach((p, i) => { const d = dkm(pos.lat, pos.lng, p.lat, p.lng); if (d <= Math.max(3, Number(p.raio_km) || 0) && (!melhor || d < melhor.d)) melhor = { i: i + 1, d }; }); if (melhor) return melhor.i; if (tv.origem_lat != null && dkm(pos.lat, pos.lng, tv.origem_lat, tv.origem_lng) <= 8 && !ps.some((p) => p.chegada)) return 0; }
  let u = 0; ps.forEach((p, i) => { if (p.chegada && Date.parse(p.chegada) <= quando && (!u || Date.parse(p.chegada) >= Date.parse(ps[u - 1].chegada))) u = i + 1; }); return u;
}
const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const VERSAO = "rf-lacres v3", BUCKET = "lacres", ASS = "🤖 _Ravi - RF Logística_";
const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" } });
const iguais = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const bytesDe = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const b64De = (u) => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const erroDe = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
let _seg = null;
async function segredos() { if (_seg) return _seg; const s = {}; for (const x of erroDe(await sb.from("rf_segredos").select("chave,valor").in("chave", ["wa_url", "wa_token", "wa_ca"])) || []) s[x.chave] = x.valor; return (_seg = s); }
async function wa(rota, corpo) {
  const s = await segredos(); if (!s.wa_url) return { ok: false, erro: "WhatsApp nao configurado" };
  try { const client = Deno.createHttpClient({ caCerts: [s.wa_ca] }); const r = await fetch(s.wa_url.replace(/\/$/, "") + rota, { method: "POST", client, headers: { "Content-Type": "application/json", "X-RF-Token": s.wa_token }, body: JSON.stringify(corpo) }); return { ok: r.ok, erro: r.ok ? null : r.status + " " + (await r.text()).slice(0, 150) }; } catch (e) { return { ok: false, erro: String(e).slice(0, 150) }; }
}
async function falar(fone, msg) {
  const r = await wa("/send-text", { phone: fone, message: msg + "\n\n" + ASS });
  if (r.ok) await sb.from("ravi_conversas").insert({ chat: fone + "@s.whatsapp.net", quem: "Ravi", papel: "ravi", texto: "(lacre) " + msg.slice(0, 2000) });
  return r;
}
async function foneMot(login) { const f = String(erroDe(await sb.rpc("denis_motorista_fone", { p_login: login })) || "").replace(/\D/g, ""); return f.length >= 10 ? (f.length <= 11 ? "55" + f : f) : ""; }
async function chefes() { const c = erroDe(await sb.from("torre_config").select("ravi_equipe").eq("id", 1).maybeSingle()); return (c?.ravi_equipe || []).filter((e) => /^(renato|marcelo)$/i.test(e.nome) && e.fone); }
const COLS = "id,placa,motorista,status,viagem_ref,origem_nome,origem_lat,origem_lng,pontos,saida_em,rota_km,chegou_em,encerrada_em,criado_em,modelo";
async function lerLacre(b64, mime) {
  const prompt = "Foto enviada por motorista de caminhao. Diga se ela mostra um LACRE de carga (lacre plastico, metalico, de cabo ou pino, com numero, normalmente na porta do bau). Leia o numero de serie impresso NO LACRE exatamente como esta, com letras e zeros a esquerda. Nao use placa do caminhao, etiqueta de carga, data ou horario da foto. Se algum digito estiver em duvida, numero vazio. Responda so JSON: {\"lacre\":true|false,\"numero\":\"\"}";
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + Deno.env.get("OPENAI_API_KEY") }, body: JSON.stringify({ model: "gpt-5.4-mini", max_completion_tokens: 300, response_format: { type: "json_object" }, messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: "data:" + (mime || "image/jpeg") + ";base64," + b64, detail: "high" } }] }] }) });
    if (!r.ok) return { erro: "IA " + r.status };
    const o = JSON.parse((await r.json()).choices[0].message.content); return { lacre: o.lacre === true, numero: String(o.numero || "").trim().slice(0, 40) };
  } catch (e) { return { erro: String(e).slice(0, 100) }; }
}
async function viagemDo(login, placa, quando) {
  let q = sb.from("torre_viagens").select(COLS).eq("modelo", "anjun").in("status", ["ativa", "aguardando", "concluida"]).gte("criado_em", new Date(quando - 12 * 864e5).toISOString());
  q = placa ? q.eq("placa", placa) : q.ilike("motorista", login.replace(/([%_\\])/g, "\\$1"));
  const l = erroDe(await q.order("criado_em", { ascending: false }).limit(8)) || [];
  const at = l.find((v) => v.status === "ativa"); if (at) return at;
  const fim = l.find((v) => v.status === "concluida" && v.encerrada_em && quando - Date.parse(v.encerrada_em) < 4 * 3600e3 && Date.parse(v.encerrada_em) - quando < 864e5), ag = l.find((v) => v.status === "aguardando");
  if (fim && ag) { const u = await ultima(ag.placa); if (u && ag.origem_lat != null && dkm(u.lat, u.lng, ag.origem_lat, ag.origem_lng) <= 15) return ag; return fim; }
  return ag || fim || null;
}
async function ultima(placa) { const u = erroDe(await sb.from("rastreio_ultima").select("lat,lng,data_pacote,velocidade,cidade,uf").eq("placa", placa).order("data_pacote", { ascending: false }).limit(1)); return u && u[0] && u[0].lat != null ? u[0] : null; }
async function posicaoEm(placa, quando) {   // posicao do rastreador mais perto da hora da foto (ate 20 min)
  const a = erroDe(await sb.from("rastreio_posicoes").select("lat,lng,data_pacote").eq("placa", placa).gte("data_pacote", new Date(quando - 20 * 60e3).toISOString()).lte("data_pacote", new Date(quando + 20 * 60e3).toISOString()).not("lat", "is", null).order("data_pacote").limit(300)) || [];
  return a.sort((x, y) => Math.abs(Date.parse(x.data_pacote) - quando) - Math.abs(Date.parse(y.data_pacote) - quando))[0] || null;
}
async function reclassificar(tv) {
  const l = erroDe(await sb.from("rf_lacres").select("*").eq("viagem_id", tv.id).eq("tipo", "foto").eq("lacre", true)) || [], c = classificar(l, (tv.pontos || []).length);
  for (const f of l) { const n = c.get(f.id); if (n && (n.momento !== f.momento || n.confere !== f.confere || (n.esperado || null) !== (f.esperado || null))) erroDe(await sb.from("rf_lacres").update({ momento: n.momento, confere: n.confere, esperado: n.esperado || null }).eq("id", f.id)); if (n) { f.momento = n.momento; f.confere = n.confere; f.esperado = n.esperado || null; } }
  return l;
}
const nomeParada = (tv, i) => i === 0 ? "saída de Feira" : semCodigo((tv.pontos[i - 1] || {}).nome) + ((tv.pontos[i - 1] || {}).local ? " (" + tv.pontos[i - 1].local + ")" : "");
async function mensagem(b) {
  const quando = Number(b.ts) > 1e12 ? Number(b.ts) : Date.now(); let quem = null;
  for (const f of [b.deAlt, b.de]) { if (!f || /@lid/.test(f)) continue; const r = erroDe(await sb.rpc("denis_quem", { p_fone: String(f).split("@")[0].split(":")[0] })); if (r && r[0]) { quem = r[0]; break; } }
  if (!quem) return { ok: true, motivo: "quem mandou nao e motorista nem equipe da RF" };
  const legenda = String(b.texto || "").slice(0, 300), pl = (legenda.toUpperCase().match(/\b([A-Z]{3})-?(\d[A-Z0-9]\d{2})\b/) || []), placa = quem.tipo === "equipe" ? (pl[1] ? pl[1] + pl[2] : "") : "";
  if (quem.tipo === "equipe" && !placa) return { ok: true, motivo: "equipe sem placa na legenda" };
  const tv = await viagemDo(quem.login, placa, quando); if (!tv) return { ok: true, motivo: "sem viagem da Anjun para " + quem.login };
  const loc = b.localizacao && Number.isFinite(Number(b.localizacao.lat)) && Number.isFinite(Number(b.localizacao.lng)) ? { lat: Number(b.localizacao.lat), lng: Number(b.localizacao.lng) } : null;
  const ras = await posicaoEm(tv.placa, quando), parada = paradaDaFoto(tv, loc || ras, quando), pt = parada ? tv.pontos[parada - 1] : { lat: tv.origem_lat, lng: tv.origem_lng };
  const reg = { viagem_id: tv.id, viagem_ref: tv.viagem_ref, placa: tv.placa, login: quem.tipo === "motorista" ? quem.login : tv.motorista, enviado_por: quem.nome, parada, msg_id: String(b.msgId || crypto.randomUUID()), foto_em: new Date(quando).toISOString(), legenda, rast_lat: ras?.lat ?? null, rast_lng: ras?.lng ?? null };
  const fone = quem.tipo === "motorista" ? await foneMot(quem.login) : "";
  if (loc) {
    const dist = pt.lat != null ? Math.round(dkm(loc.lat, loc.lng, pt.lat, pt.lng) * 1000) : null; Object.assign(reg, { tipo: "local", lat: loc.lat, lng: loc.lng, dist_m: dist });
    if (b.simular) return { ok: true, simulado: true, reg };
    const g = await sb.from("rf_lacres").upsert(reg, { onConflict: "msg_id", ignoreDuplicates: true }).select("id"); erroDe(g); if (!g.data.length) return { ok: true, motivo: "repetida" };
    await sb.from("rf_dossies").update({ refazer: true }).eq("viagem_id", tv.id);
    return { ok: true, reg };
  }
  if (!b.anexo_b64 || !/^image\//.test(String(b.anexo_mime || ""))) return { ok: true, motivo: "nao e foto" };
  const li = await lerLacre(String(b.anexo_b64), String(b.anexo_mime));
  Object.assign(reg, { tipo: "foto", lacre: li.erro ? true : li.lacre, numero: li.numero || null, obs: li.erro || null });
  if (b.simular) return { ok: true, simulado: true, reg };
  const ext = /png/.test(b.anexo_mime) ? "png" : "jpg", path = tv.id + "/" + reg.parada + "-" + quando + "-" + reg.msg_id.replace(/[^A-Za-z0-9]/g, "").slice(-12) + "." + ext;
  erroDe(await sb.storage.from(BUCKET).upload(path, bytesDe(String(b.anexo_b64)), { contentType: String(b.anexo_mime).split(";")[0], upsert: true })); reg.foto_path = path; reg.foto_mime = String(b.anexo_mime).split(";")[0];
  const g = await sb.from("rf_lacres").upsert(reg, { onConflict: "msg_id", ignoreDuplicates: true }).select("id"); erroDe(g); if (!g.data.length) return { ok: true, motivo: "repetida" };
  if (!reg.lacre) return { ok: true, id: g.data[0].id, motivo: "foto guardada, mas nao mostra lacre (fora do dossie)" };
  await reclassificar(tv); await sb.from("rf_dossies").update({ refazer: true }).eq("viagem_id", tv.id);
  if (fone) await falar(fone, reg.numero ? `✅ Foto do lacre nº *${reg.numero}* guardada — ${nomeParada(tv, parada)}.` : `📷 Recebi a foto do lacre (${nomeParada(tv, parada)}), mas não consegui ler o número. Pode mandar outra mais de perto no grupo?`);
  return { ok: true, id: g.data[0].id, reg };
}
// nome da rota com o acento certo: usa o nome das cidades das paradas ("ROTA JATOBA" -> "Rota Jatobá")
function nomeRota(r, ps) {
  const sa = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); let t = String(r || "").toLowerCase().replace(/(^|[\s/-])\S/g, (x) => x.toUpperCase());
  for (const p of ps) { const c = semCodigo(p.nome).split("/")[0], i = sa(t).indexOf(sa(c)); if (c && i >= 0 && sa(t).length === t.length) t = t.slice(0, i) + c + t.slice(i + c.length); } return t;
}
async function montar(tv) {
  const l = await reclassificar(tv), locais = erroDe(await sb.from("rf_lacres").select("*").eq("viagem_id", tv.id).eq("tipo", "local").order("foto_em")) || [], ps = tv.pontos || [], trilha = [];
  const fim = tv.encerrada_em || tv.chegou_em || new Date().toISOString();
  if (tv.saida_em) for (let de = 0; de < 20000; de += 1000) { const p = erroDe(await sb.from("rastreio_posicoes").select("lat,lng").eq("placa", tv.placa).gte("data_pacote", tv.saida_em).lte("data_pacote", fim).not("lat", "is", null).order("data_pacote").range(de, de + 999)) || []; p.forEach((x) => trilha.push([x.lat, x.lng])); if (p.length < 1000) break; }
  const foto = async (i, m, titulo) => { const f = l.filter((x) => x.parada === i && x.momento === m).pop(); if (!f) return { titulo }; const d = await sb.storage.from(BUCKET).download(f.foto_path); return { titulo, numero: f.numero, em: f.foto_em, mime: f.foto_mime, bytes: d.data ? new Uint8Array(await d.data.arrayBuffer()) : null, r: f }; };
  const paradas = [];
  for (let i = 0; i <= ps.length; i++) {
    const p = i ? ps[i - 1] : { nome: tv.origem_nome || "Feira de Santana/BA", lat: tv.origem_lat, lng: tv.origem_lng, saida: tv.saida_em }, notas = [], fotos = i ? [await foto(i, "chegada", "Lacre que chegou"), await foto(i, "novo", "Lacre novo")] : [await foto(0, "saida", "Lacre da saída")];
    if (i) { const c = fotos[0].r, de = i === 1 ? "da saída" : "da parada " + (i - 1); if (c && c.confere === true) notas.push({ ok: true, txt: "Mesmo lacre " + de }); else if (c && c.confere === false) notas.push({ ok: false, txt: "Lacre diferente " + de + " (nº " + c.esperado + ")" }); else if (c) notas.push({ ok: false, txt: "Conferir o número do lacre" }); }
    const lo = locais.filter((x) => x.parada === i).pop(); if (lo && lo.dist_m != null) notas.push(lo.dist_m <= 1500 ? { ok: true, txt: "Localização enviada confere" } : { ok: false, txt: "Localização enviada a " + (lo.dist_m / 1000).toFixed(1).replace(".", ",") + " km do ponto" });
    paradas.push({ n: i, nome: i ? p.nome : "Feira de Santana/BA", local: p.local || "", chegada: p.chegada || null, saida: p.saida || null, lat: lo ? lo.lat : p.lat, lng: lo ? lo.lng : p.lng, fotos, notas });
  }
  const hp = erroDe(await sb.from("rf_horario_paradas").select("plano").eq("viagem_id", tv.id).maybeSingle()), plano = hp?.plano || {}, km = (plano.itens || []).reduce((a, x) => a + (Number(x.km) || 0), 0) || Number(tv.rota_km) || 0;
  const feitas = ps.filter((p) => p.chegada), ult = feitas.map((p) => p.chegada).sort().pop(), base = tv.saida_em || tv.criado_em, dd = (d) => d ? (diaBA(d) !== diaBA(base) ? diaBA(d) + " " : "") + hhBA(d) : "--";
  const q = erroDe(await sb.rpc("rf_lacres_motorista_nome", { p_login: tv.motorista }));
  return { D: { placa: tv.placa, motorista: q || String(tv.motorista || "").replace(/\./g, " "), rota: nomeRota(plano.rota, ps), data: diaBA(base) + "/" + new Date(Date.parse(base) - 3 * 3600e3).getUTCFullYear(), saida: dd(tv.saida_em), ultima: dd(ult), kmPrev: km ? Math.round(km).toLocaleString("pt-BR") + " km" : "--", feitas: feitas.length, total: ps.length, trilha, emitido: diaBA(new Date().toISOString()) + " às " + hhBA(new Date().toISOString()), paradas }, fotos: l };
}
async function dossie(id, op = {}) {
  const tv = erroDe(await sb.from("torre_viagens").select(COLS).eq("id", id).eq("modelo", "anjun").maybeSingle()); if (!tv) return { ok: false, erro: "viagem da Anjun nao encontrada" };
  const { D, fotos } = await montar(tv), u = await desenharDossie(D), nome = `Dossie ${tv.placa} ${D.data.replace(/\//g, "-")}.pdf`, path = tv.id + "/dossie.pdf";
  if (op.simular) return { ok: true, simulado: true, nome, tamanho: u.length, pdf_b64: op.devolver ? b64De(u) : undefined };
  erroDe(await sb.storage.from(BUCKET).upload(path, u, { contentType: "application/pdf", upsert: true }));
  const falta = D.paradas.flatMap((p) => p.fotos.filter((f) => !f.r).map((f) => (p.n ? "parada " + p.n : "saída") + " (" + f.titulo.toLowerCase() + ")")), dif = fotos.filter((f) => f.momento === "chegada" && f.confere === false).length;
  erroDe(await sb.from("rf_dossies").upsert({ viagem_id: tv.id, viagem_ref: tv.viagem_ref, placa: tv.placa, path, nome, faltas: falta, divergencias: dif, refazer: false, gerado_em: new Date().toISOString() }, { onConflict: "viagem_id" }));
  let env = null;
  if (op.enviar) { env = []; const cap = `📋 *Dossiê da viagem ${tv.placa}* — ${D.rota}, ${D.data}\n${D.feitas} de ${D.total} paradas.${dif ? "\n⚠️ " + dif + " lacre(s) diferente(s) do colocado antes." : ""}${falta.length ? "\nFotos que faltaram: " + falta.join("; ") + "." : "\n✅ Todas as fotos recebidas."}\n\n${ASS}`; for (const e of await chefes()) env.push({ para: e.nome, ...(await wa("/send-document", { phone: e.fone, doc_b64: b64De(u), mimetype: "application/pdf", fileName: nome, caption: cap })) }); if (env.some((x) => x.ok)) erroDe(await sb.from("rf_dossies").update({ enviado_em: new Date().toISOString() }).eq("viagem_id", tv.id)); }
  return { ok: true, nome, path, faltas: falta, divergencias: dif, enviado: env };
}
async function rotina(simular) {
  const feito = [], ag = Date.now(), hBA = new Date(ag - 3 * 3600e3).getUTCHours();
  // 1) lacre que nao bate: Renato e Marcelo no privado (espera 10 min para a outra foto chegar)
  for (const f of erroDe(await sb.from("rf_lacres").select("*").eq("momento", "chegada").eq("confere", false).is("alertado_em", null).lt("criado_em", new Date(ag - 10 * 60e3).toISOString()).gt("criado_em", new Date(ag - 864e5).toISOString())) || []) {
    const tv = erroDe(await sb.from("torre_viagens").select(COLS).eq("id", f.viagem_id).maybeSingle()); if (!tv) continue;
    const msg = `⚠️ *Lacre não bate — ${f.placa}*\n${nomeParada(tv, f.parada)}: a foto mostra o nº *${f.numero}*, mas o último lacre colocado foi o nº *${f.esperado}*.\nPode ser violação ou o motorista mandou só a foto do lacre novo. Confira com ${String(f.login).split(".")[0]}.`;
    feito.push({ alerta: f.id, msg }); if (simular) continue; let ok = false; for (const e of await chefes()) ok = (await falar(e.fone, msg)).ok || ok; if (ok) erroDe(await sb.from("rf_lacres").update({ alertado_em: new Date().toISOString() }).eq("id", f.id));
  }
  // 2) foto que falta: cobra o motorista no privado, so com o caminhao parado, das 6h as 22h, a cada 30 min, no maximo 3 vezes por foto
  if (hBA >= 6 && hBA < 22) for (const tv of erroDe(await sb.from("torre_viagens").select(COLS).eq("modelo", "anjun").eq("status", "ativa")) || []) {
    const { count } = await sb.from("rf_lacres").select("id", { count: "exact", head: true }).ilike("login", String(tv.motorista || "")).eq("tipo", "foto"); if (!count) continue;   // so quem ja esta mandando no grupo
    const u = await ultima(tv.placa); if (!u || Number(u.velocidade) > 3 || ag - Date.parse(u.data_pacote) > 20 * 60e3) continue;
    const l = await reclassificar(tv), tem = (i, m) => l.some((f) => f.parada === i && f.momento === m), ps = tv.pontos || []; let falta = null;
    const i = ps.findIndex((p) => p.chegada && !p.saida && ag - Date.parse(p.chegada) > 15 * 60e3 && dkm(u.lat, u.lng, p.lat, p.lng) <= Math.max(3, Number(p.raio_km) || 0)) + 1;
    if (i && !tem(i, "chegada") && !tem(i, "novo")) falta = { k: i + "-chegada", t: `a foto do lacre que chegou em *${nomeParada(tv, i)}* (antes de romper) e a localização` };
    else if (!i) { let n = 0; ps.forEach((p, k) => { if (p.saida) n = k + 1; }); if (n ? !tem(n, "novo") : tv.saida_em && !tem(0, "saida")) falta = { k: n + (n ? "-novo" : "-saida"), t: n ? `a foto do lacre novo colocado em *${nomeParada(tv, n)}*` : "a foto do lacre da saída" }; }
    if (!falta) continue;
    const c = erroDe(await sb.from("rf_lacres_cobrancas").select("*").eq("viagem_id", tv.id).eq("item", falta.k).maybeSingle()); if (c && (c.vezes >= 3 || ag - Date.parse(c.ultima_em) < 30 * 60e3)) continue;
    const msg = `📷 Oi, ${String(tv.motorista).split(".")[0]}! Falta ${falta.t}. Manda no grupo de monitoramento da Anjun, por favor.`; feito.push({ cobranca: tv.placa, item: falta.k, msg }); if (simular) continue;
    const fone = await foneMot(tv.motorista); if (fone && (await falar(fone, msg)).ok) erroDe(await sb.from("rf_lacres_cobrancas").upsert({ viagem_id: tv.id, item: falta.k, vezes: (c?.vezes || 0) + 1, ultima_em: new Date().toISOString() }, { onConflict: "viagem_id,item" }));
  }
  // 3) dossie: 20 min depois do fim; se chegar foto depois, refaz o arquivo sem mandar de novo
  for (const tv of erroDe(await sb.from("torre_viagens").select("id,placa").eq("modelo", "anjun").eq("status", "concluida").lt("encerrada_em", new Date(ag - 20 * 60e3).toISOString()).gt("encerrada_em", new Date(ag - 3 * 864e5).toISOString())) || []) {
    const { count } = await sb.from("rf_lacres").select("id", { count: "exact", head: true }).eq("viagem_id", tv.id).eq("tipo", "foto").eq("lacre", true); if (!count) continue;
    const d = erroDe(await sb.from("rf_dossies").select("refazer,enviado_em").eq("viagem_id", tv.id).maybeSingle()); if (d && d.enviado_em && !d.refazer) continue;
    feito.push({ dossie: tv.placa }); if (!simular) feito.push(await dossie(tv.id, { enviar: !d?.enviado_em }));
  }
  return { ok: true, feito };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return j({});
  try {
    const b = await req.json().catch(() => ({})), s = await segredos(); let servidor = iguais(req.headers.get("x-rf-token") || "", s.wa_token || "");
    const cron = req.headers.get("x-cron-token"); if (!servidor && cron) servidor = !!(await sb.rpc("rastreio_cron_ok", { tok: cron })).data;
    if (!servidor) {   // app: usuario logado com acesso a Torre, so abre o dossie
      const au = req.headers.get("Authorization") || "", c = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: au } }, auth: { persistSession: false } });
      const { data: pode } = await c.rpc("torre_pode"); if (pode !== true || b.acao !== "abrir") return j({ ok: false, erro: "sem permissao" }, 401);
      const r = await dossie(String(b.viagem_id || "")); if (!r.ok) return j(r); const { data } = await sb.storage.from(BUCKET).createSignedUrl(r.path, 600, { download: b.baixar ? r.nome : false }); return j({ ...r, url: data?.signedUrl });
    }
    if (b.acao === "mensagem") return j(await mensagem(b));
    if (b.acao === "rotina") return j(await rotina(!!b.simular));
    if (b.acao === "dossie") return j(await dossie(String(b.viagem_id || ""), b));
    if (b.acao === "limpar_teste") {   // so linhas de teste (msg_id "teste-...")
      const l = erroDe(await sb.from("rf_lacres").select("id,viagem_id,foto_path").like("msg_id", "teste-%")) || []; const fs = l.map((x) => x.foto_path).filter(Boolean); if (fs.length) erroDe(await sb.storage.from(BUCKET).remove(fs));
      if (l.length) erroDe(await sb.from("rf_lacres").delete().in("id", l.map((x) => x.id))); return j({ ok: true, apagadas: l.length });
    }
    return j({ ok: true, versao: VERSAO });
  } catch (e) { console.error(e); return j({ ok: false, erro: String(e?.message || e).slice(0, 300) }, 500); }
});
