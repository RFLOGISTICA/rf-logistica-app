// ===== intercorrencias da viagem: atrasos, paradas fora do programado e ocorrencias, com o motivo que o motorista deu
const durTxt = (m) => { m = Math.max(0, Math.round(m)); return m < 60 ? m + " min" : Math.floor(m / 60) + "h" + String(m % 60).padStart(2, "0"); };
const nomeCid = (s) => { let c = String(s || "").replace(/`/g, "'").split(/ em /).pop().trim(); return c.toLowerCase().replace(/(^|[\s'])([a-zà-ú])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(D[aeo]s?)\b/g, (x) => x.toLowerCase()).replace(/D'Á|D'á/g, "d'Á").replace(/\/([A-Za-z]{2})$/, (x) => x.toUpperCase()); };
function intercorrencias(tv, plano, avisos, eventos, paradas, chamados) {
  const T = Date.parse, out = [], pts = tv.pontos || [], ini = T(tv.saida_em), fim = tv.encerrada_em ? T(tv.encerrada_em) : Infinity;
  const noPonto = (a) => a.lat != null && pts.some((p) => dkm(a.lat, a.lng, p.lat, p.lng) <= Math.max(0.6, Number(p.raio_km) || 0));
  const naEntrega = (m) => /entrega|cliente|descarga|dep[oó]sito|chegada|carregamento/i.test(m) && !/pernoite|fiscal/i.test(m);
  // 1) paradas: o motorista avisou (motivo) e/ou o rastreador viu (tempo); a mesma parada vira uma linha so
  const l = [];
  for (const p of paradas || []) { if (p.fim && T(p.fim) > ini && T(p.ini) < fim && !noPonto(p)) l.push({ a: T(p.ini), b: T(p.fim), cid: nomeCid(p.cidade), mot: [], ras: true }); }
  for (const e of eventos || []) {
    const mo = String(e.dados?.motivo || "").trim(), a = T(e.em), b = e.dados?.retomada_em ? T(e.dados.retomada_em) : a; if (a < ini || a > fim || naEntrega(mo)) continue;
    const c = nomeCid((/ em (.+?), às /.exec(e.msg || "") || [])[1]);
    const x = l.find((q) => a <= q.b + 6e4 && b >= q.a - 6e4); if (x) { if (mo && !x.mot.includes(mo)) x.mot.push(mo); x.a = Math.min(x.a, a); x.b = Math.max(x.b, b); if (/\//.test(c) && !/\//.test(x.cid)) x.cid = c; } else l.push({ a, b, cid: c, mot: mo ? [mo] : [], ras: false });
  }
  const chs = (chamados || []).map((c) => ({ a: T(c.criado_em), t: String(c.assunto || ""), usado: false }));
  l.sort((p, q) => p.a - q.a);
  for (const x of l) {
    const c = chs.find((q) => !q.usado && !x.mot.length && q.a >= x.a - 30 * 6e4 && q.a <= x.b + 5 * 6e4); if (c) { c.usado = true; x.mot.push(c.t); }
    if ((x.b - x.a) / 6e4 < 5 && !/fiscal|pol[ií]cia|acidente|pneu|quebr/i.test(x.mot.join(" "))) continue;
    out.push({ em: x.a, tipo: /pernoite/i.test(x.mot.join(" ")) ? "Pernoite" : "Parada fora do programado", onde: x.cid, det: hhBA(new Date(x.a).toISOString()) + " às " + hhBA(new Date(x.b).toISOString()) + (diaBA(new Date(x.a).toISOString()) !== diaBA(new Date(x.b).toISOString()) ? " do dia " + diaBA(new Date(x.b).toISOString()) : "") + " (" + durTxt((x.b - x.a) / 6e4) + ")", motivo: x.mot.length ? x.mot.sort((p, q) => q.length - p.length)[0] : "" });
  }
  // 2) chamados que nao sao uma parada (bau trancado, alarme...)
  for (const c of chs) if (!c.usado) out.push({ em: c.a, tipo: "Ocorrência", onde: "", det: "Aviso às " + hhBA(new Date(c.a).toISOString()), motivo: c.t });
  // 3) atraso na chegada: compara com o previsto; motivo = o que o motorista respondeu, senao o que ficou registrado no trecho
  const its = (plano && plano.itens) || [], tol = Number(plano && plano.tolerancia) || 30; let ant = ini;
  for (const i of its) {
    if (i.chegada && Number(i.dif) > tol) {
      const cheg = T(i.chegada), just = String((avisos && avisos[i.n] && avisos[i.n].motivo) || "").trim(), noT = l.filter((x) => x.a >= ant - 6e4 && x.a < cheg && (x.b - x.a) / 6e4 >= 5 && x.mot.length && !/pernoite/i.test(x.mot.join(" ")));
      out.push({ em: cheg, tipo: "Atraso na chegada", onde: nomeCid(i.nome), det: "Previsto " + hhBA(i.previsto) + ", chegou " + hhBA(i.chegada) + " (" + durTxt(i.dif) + " depois)", motivo: just, trecho: just ? "" : noT.map((x) => x.mot[0] + " " + durTxt((x.b - x.a) / 6e4)).join(", ") });
    }
    if (i.saida) ant = T(i.saida);
  }
  return out.sort((p, q) => p.em - q.em).map((x) => ({ ...x, dia: diaBA(new Date(x.em).toISOString()) }));
}
