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
  const fw = 82, amp = [];
  for (const p of D.paradas) {
    const fh = p.n === 0 && !p.fotos.some((f) => f.bytes) ? 44 : 118;
    const tx = M + 48, tmax = W - 2 * M - 48 - 4 * fw - 46, linhas = []; for (const n of p.notas || []) for (const [i, l] of quebra(n.txt, 9.5, B, tmax - 12).entries()) linhas.push({ l, ok: n.ok, i });
    const ch = Math.max(fh + 52, 62 + (p.local ? 12 : 0) + linhas.length * 13 + 12);
    if (y - ch < M + 2) nova();
    pg.drawRectangle({ x: M, y: y - ch, width: W - 2 * M, height: ch, color: CARD });
    pg.drawCircle({ x: M + 24, y: y - 24, size: 13, color: OURO }); t(String(p.n), M + 24 - larg(String(p.n), 14, B) / 2, y - 29, 14, B, PRETO);
    let l = y - 24; for (const z of quebra(semCodigo(p.nome), 13, B, tmax)) { t(cabe(z, 13, B, tmax), tx, l, 13, B); l -= 15; }
    if (p.local) for (const z of quebra(p.local, 9, F, tmax)) { t(z, tx, l + 1, 9, F, CINZA); l -= 11; }
    for (const z of p.n === 0 ? ["Saída " + hhBA(p.saida)] : p.chegada ? ["Chegada " + diaBA(p.chegada) + " " + hhBA(p.chegada)].concat(p.saida ? ["Saída " + diaBA(p.saida) + " " + hhBA(p.saida)] : []) : ["Sem chegada registrada"]) { t(z, tx, l, 10.5); l -= 13; }
    if (p.lat != null) t(Number(p.lat).toFixed(5) + ", " + Number(p.lng).toFixed(5), tx, l, 9.5, F, CINZA); l -= 16;
    for (const z of linhas) { if (z.i === 0) { if (z.ok) { pg.drawLine({ start: { x: tx, y: l + 3.5 }, end: { x: tx + 3, y: l + 0.5 }, thickness: 1.4, color: OURO }); pg.drawLine({ start: { x: tx + 3, y: l + 0.5 }, end: { x: tx + 8.5, y: l + 7 }, thickness: 1.4, color: OURO }); } else t("!", tx + 2, l, 11, B, BR); } t(z.l, tx + 12, l, 9.5, B, z.ok ? OURO : BR); l -= 13; }
    const fs = p.fotos; for (let i = 0; i < fs.length; i++) {
      const f = fs[i], x = W - M - 12 - (fs.length - i) * fw - (fs.length - 1 - i) * 8, fy = y - 12 - fh; let img = null;
      if (f.bytes) { try { img = /png/i.test(f.mime || "") ? await pdf.embedPng(f.bytes) : await pdf.embedJpg(f.bytes); } catch (_) { try { img = await pdf.embedPng(f.bytes); } catch (_) { img = null; } } }
      if (img) amp.push({ img, p, f });
      if (img) { pg.drawRectangle({ x, y: fy, width: fw, height: fh, color: PRETO }); const e = Math.min(fw / img.width, fh / img.height), iw = img.width * e, ih = img.height * e; pg.drawImage(img, { x: x + (fw - iw) / 2, y: fy + (fh - ih) / 2, width: iw, height: ih }); }
      else { pg.drawRectangle({ x, y: fy, width: fw, height: fh, borderColor: BORDA, borderWidth: 1, borderDashArray: [4, 3] }); const s = f.bytes ? "foto não abriu" : "sem foto"; t(s, x + (fw - larg(s, 9.5)) / 2, fy + fh / 2 - 3, 9.5, F, CINZA); }
      t(f.titulo, x, fy - 12, 9, B); const lac = /lacre/i.test(f.titulo); t(f.em ? (lac ? cabe(f.numero ? "nº " + f.numero : "nº ilegível", 8.5, F, fw) : hhBA(f.em)) : "não enviada", x, fy - 23, 8.5, F, CINZA); if (f.em && lac) t(f.semHora ? "sem horário" : hhBA(f.em), x, fy - 33, 8.5, F, CINZA);
    }
    y -= ch + 8;
  }
  // v10: intercorrencias (atrasos, paradas fora do programado, ocorrencias) com o motivo
  if (D.inter) {
    const IT = D.inter, cab = (cont) => { t("INTERCORRÊNCIAS" + (cont ? " (continuação)" : ""), M, y - 16, 14, B, OURO); if (!cont) { const r = D.interResumo || ""; t(r, W - M - larg(r, 10), y - 15, 10, F, CINZA); } y -= 26; };
    const alt = (x) => 40 + quebra(x._m, 10, F, W - 2 * M - 74).length * 13;
    for (const x of IT) x._m = x.motivo ? "Motivo: " + x.motivo.charAt(0).toUpperCase() + x.motivo.slice(1) : x.trecho ? "Motorista não disse o motivo. No trecho: " + x.trecho : "Motivo não informado pelo motorista";
    if (y - 26 - (IT.length ? alt(IT[0]) : 30) < M + 2) nova(); cab(false);
    if (!IT.length) { pg.drawRectangle({ x: M, y: y - 30, width: W - 2 * M, height: 30, color: CARD }); t("Viagem sem atraso e sem parada fora do programado.", M + 14, y - 19, 10.5); y -= 38; }
    for (const x of IT) {
      const h = alt(x); if (y - h < M + 2) { nova(); cab(true); } pg.drawRectangle({ x: M, y: y - h, width: W - 2 * M, height: h, color: CARD }); pg.drawRectangle({ x: M, y: y - h, width: 3, height: h, color: x.motivo || x.tipo === "Pernoite" ? OURO : BR });
      t(x.dia, M + 14, y - 17, 10.5, B, OURO); t(hhBA(new Date(x.em).toISOString()), M + 14, y - 31, 10, F, CINZA);
      t(cabe(x.tipo + (x.onde ? " - " + x.onde : ""), 11, B, W - 2 * M - 74), M + 62, y - 17, 11, B); t(x.det, M + 62, y - 31, 10, F, CINZA);
      let yy = y - 45; for (const z of quebra(x._m, 10, F, W - 2 * M - 74)) { t(z, M + 62, yy, 10, F, x.motivo ? BR : CINZA); yy -= 13; } y -= h + 6;
    }
  }
  // v4: fotos ampliadas, 4 por pagina; romaneio fotografado em pe sai deitado, para dar para ler
  const cw = (W - 2 * M - 12) / 2, chh = 372;
  for (let i = 0; i < amp.length; i++) {
    if (i % 4 === 0) { nova(); t("FOTOS AMPLIADAS", M, y - 14, 14, B, OURO); const d2 = D.placa + " · " + D.data; t(d2, W - M - larg(d2, 10), y - 13, 10, F, CINZA); y -= 24; }
    const { img, p, f } = amp[i], x = M + (i % 2) * (cw + 12), top = y - (i % 4 > 1 ? chh + 10 : 0), ah = chh - 40, vira = /romaneio/i.test(f.titulo) && img.height > img.width;
    pg.drawRectangle({ x, y: top - chh, width: cw, height: chh, color: CARD });
    const iw0 = vira ? img.height : img.width, ih0 = vira ? img.width : img.height, e = Math.min((cw - 16) / iw0, (ah - 8) / ih0), dw = iw0 * e, dh = ih0 * e, ix = x + (cw - dw) / 2, iy = top - 8 - (ah - 8 - dh) / 2 - dh;
    if (vira) pg.drawImage(img, { x: ix + dw, y: iy, width: dh, height: dw, rotate: degrees(90) }); else pg.drawImage(img, { x: ix, y: iy, width: dw, height: dh });
    t(cabe(f.titulo + (f.numero ? " nº " + f.numero : ""), 11, B, cw - 20), x + 10, top - chh + 24, 11, B); t(cabe((p.n ? "Parada " + p.n + " · " : "") + semCodigo(p.nome) + " · " + (f.semHora ? "foto sem horário" : diaBA(f.em) + " " + hhBA(f.em)), 9, F, cw - 20), x + 10, top - chh + 10, 9, F, CINZA);
  }
  const ps = pdf.getPages(); ps.forEach((p, i) => { pg = p; t("Horários de Brasília. Percurso, chegadas e saídas pelo rastreador; fotos enviadas pelo motorista. Emitido em " + D.emitido + ".", M, 14, 7.5, F, CINZA); const s = (i + 1) + "/" + ps.length; t(s, W - M - larg(s, 7.5), 14, 7.5, F, CINZA); });
  return await pdf.save();
}
