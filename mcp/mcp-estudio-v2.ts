// mcp-estudio v1 (02/12/2026) — servidor MCP DEFINITIVO do Estúdio de Vídeo (RF Sistemas)
// Login seguro: OAuth 2.1 do próprio Supabase Auth (o usuário entra com o login do RF na tela oauth-consent.html).
// Só usuários liberados em mcp_acessos (servidor='mcp-estudio', user_id, ativo) entram. Hoje: o master.
// Regras: consulta ao Estúdio + sugestão de roteiro (fica pendente; só o master aprova no app). Nada é gerado,
// pago ou publicado por aqui. Toda chamada vai para mcp_log. Desligar: update mcp_acessos set ativo=false where id=...
// v2 (03/12/2026, pedido do Renato): CAMPANHA SEMANAL — a Joana cria as artes e manda cada post (segunda/quarta/sexta,
// até 4 por semana, sempre 08:00) pela ferramenta campanha_enviar_post; o post entra em Campanhas como "Aguardando aprovação"
// (função SQL campanha_ia_inserir). O Renato aprova a SEMANA INTEIRA com um botão no app (RFL v947) e o robô de publicação
// (Metricool) agenda nas 4 redes. A imagem chega pelo recurso de arquivos do ChatGPT (_meta "openai/fileParams").
import { createClient } from "npm:@supabase/supabase-js@2";

const SERVIDOR = "mcp-estudio";
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const RECURSO = SB_URL + "/functions/v1/" + SERVIDOR;
const META_URL = RECURSO + "/.well-known/oauth-protected-resource";
const VERSAO = "2.0.0";
const LIMITE_HORA = 60;
const sb = createClient(SB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, mcp-session-id, mcp-protocol-version, authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "WWW-Authenticate",
};
const resp = (obj: unknown, st = 200) => new Response(obj == null ? null : JSON.stringify(obj), { status: st, headers: { ...CORS, "Content-Type": "application/json" } });


const FERRAMENTAS = [
  {
    name: "estudio_listar_projetos",
    title: "Listar projetos do Estúdio de Vídeo",
    description: "Lista os projetos de vídeo do Estúdio da RF Logística (mais recentes primeiro): título, tipo, formato, situação e briefing resumido. Somente leitura.",
    inputSchema: { type: "object", properties: { limite: { type: "integer", minimum: 1, maximum: 30, description: "Quantos projetos (padrão 15)" } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "estudio_ver_projeto",
    title: "Ver um projeto do Estúdio",
    description: "Mostra o briefing e o plano (cenas, narração, trilha) de um projeto do Estúdio pelo id. Somente leitura.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "id (uuid) do projeto, vindo de estudio_listar_projetos" } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "estudio_sugerir_roteiro",
    title: "Deixar sugestão de roteiro",
    description: "Registra uma SUGESTÃO de roteiro para o Estúdio. Entra como rascunho PENDENTE; nada é criado, gerado ou publicado até o Renato aprovar no sistema.",
    inputSchema: {
      type: "object",
      properties: {
        titulo: { type: "string", maxLength: 150 },
        roteiro: { type: "string", maxLength: 8000, description: "Roteiro com as cenas e a narração" },
        projeto_id: { type: "string", description: "Opcional: id do projeto a que a sugestão se refere" },
        observacao: { type: "string", maxLength: 1000 },
      },
      required: ["titulo", "roteiro"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "campanha_contexto",
    title: "Dados reais e regras da campanha semanal",
    description: "Antes de criar a campanha semanal da RF Logística, chame esta ferramenta: traz os dados REAIS (rotas com espaço livre no baú, cidades atendidas, frota) e as regras (dias, horário, redes, identidade visual, contatos permitidos). Somente leitura.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "campanha_enviar_post",
    title: "Enviar um post da campanha semanal (fica aguardando aprovação)",
    description: "Envia UM post da campanha semanal: a imagem (arte final pronta) + título + legenda + hashtags + dia (AAAA-MM-DD). Publica sempre às 08:00 (Bahia) nas redes conectadas, MAS só depois que o Renato aprovar a semana no sistema. Use segunda, quarta e sexta (até 4 posts por semana, um por dia). Chame uma vez por post.",
    inputSchema: {
      type: "object",
      properties: {
        imagem: { type: "object", properties: { download_url: { type: "string" }, file_id: { type: "string" }, mime_type: { type: "string" }, file_name: { type: "string" } }, required: ["download_url", "file_id"], additionalProperties: false, description: "A arte final do post (PNG ou JPG)" },
        dia: { type: "string", description: "Dia da publicação, AAAA-MM-DD (dia útil, a partir de amanhã)" },
        titulo: { type: "string", maxLength: 70, description: "Nome curto do post (só para a lista)" },
        legenda: { type: "string", maxLength: 2000 },
        hashtags: { type: "string", maxLength: 400 },
      },
      required: ["imagem", "dia", "titulo", "legenda"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    _meta: { "openai/fileParams": ["imagem"] },
  },
  {
    name: "campanha_ver_semana",
    title: "Ver os posts de uma semana",
    description: "Lista os posts da campanha de uma semana (informe qualquer dia da semana, AAAA-MM-DD) e a situação de cada um (aguardando aprovação, aprovado, publicado). Somente leitura.",
    inputSchema: { type: "object", properties: { dia: { type: "string", description: "Qualquer dia da semana, AAAA-MM-DD" } }, required: ["dia"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const corta = (s: unknown, n: number) => { const t = String(s ?? ""); return t.length > n ? t.slice(0, n) + "…" : t; };
const texto = (t: string, erro = false) => ({ content: [{ type: "text", text: t }], isError: erro });

async function executar(nome: string, a: Record<string, unknown>, acessoId: number, origem: string) {
  if (nome === "estudio_listar_projetos") {
    const lim = Math.min(Math.max(Number(a.limite) || 15, 1), 30);
    const { data, error } = await sb.from("estudio_projetos").select("id,titulo,tipo,formato,status,briefing,criado_em,atualizado_em").order("atualizado_em", { ascending: false, nullsFirst: false }).limit(lim);
    if (error) throw new Error("falha ao ler projetos");
    const lista = (data || []).map((p) => ({ id: p.id, titulo: p.titulo, tipo: p.tipo, formato: p.formato, situacao: p.status, briefing: corta(p.briefing, 300), atualizado_em: p.atualizado_em || p.criado_em }));
    return texto(JSON.stringify({ total: lista.length, projetos: lista }, null, 1));
  }
  if (nome === "estudio_ver_projeto") {
    const id = String(a.id || "");
    if (!UUID.test(id)) return texto("id inválido", true);
    const { data, error } = await sb.from("estudio_projetos").select("id,titulo,tipo,formato,status,briefing,plano,atualizado_em").eq("id", id).maybeSingle();
    if (error) throw new Error("falha ao ler projeto");
    if (!data) return texto("projeto não encontrado", true);
    const plano = corta(JSON.stringify(data.plano ?? {}), 9000);
    return texto(JSON.stringify({ id: data.id, titulo: data.titulo, tipo: data.tipo, formato: data.formato, situacao: data.status, briefing: data.briefing, plano }, null, 1));
  }
  if (nome === "estudio_sugerir_roteiro") {
    const titulo = String(a.titulo || "").trim().slice(0, 150);
    const roteiro = String(a.roteiro || "").trim().slice(0, 8000);
    if (!titulo || !roteiro) return texto("titulo e roteiro são obrigatórios", true);
    const pid = a.projeto_id && UUID.test(String(a.projeto_id)) ? String(a.projeto_id) : null;
    const { data, error } = await sb.from("estudio_sugestoes").insert({ origem, acesso_id: acessoId, projeto_id: pid, titulo, roteiro, observacao: a.observacao ? String(a.observacao).slice(0, 1000) : null }).select("id").single();
    if (error) throw new Error("falha ao gravar sugestão");
    return texto(`Sugestão nº ${data.id} registrada como PENDENTE. Ela só vira projeto/vídeo depois que o Renato aprovar no sistema.`);
  }
  if (nome === "campanha_contexto") {
    let fatos: unknown = null;
    try {
      const { data: seg } = await sb.from("rf_segredos").select("valor").eq("chave", "teste_chave").maybeSingle();
      const r = await fetch(SB_URL + "/functions/v1/estudio", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao: "fatos", teste_chave: seg?.valor }) });
      const j = await r.json(); fatos = j?.fatos ?? null;
      if (fatos && typeof fatos === "object") delete (fatos as Record<string, unknown>).contatos_internos;
    } catch (_) { fatos = null; }
    const regras = {
      empresa: "RF Logística — transporte rodoviário de cargas, base em Feira de Santana/BA, frota própria de caminhões toco e 3/4 (sem carretas), atende a Bahia e o Nordeste.",
      calendario: "Até 4 posts por semana, um por dia: segunda, quarta e sexta (o 4º é opcional, em outro dia útil). Publicação SEMPRE às 08:00 (Bahia).",
      redes: "Sai em todas as redes conectadas: Instagram, Facebook, LinkedIn e Google Meu Negócio. No Google o sistema tira hashtags e telefone sozinho.",
      aprovacao: "Nada é publicado sem o Renato aprovar a semana inteira no sistema (um botão).",
      identidade: "Visual preto, grafite e dourado (#D4A017). Nada de azul ou vermelho como cor principal. Caminhões rígidos (toco/3/4), nunca carreta. Mascote oficial: Ravi (robô branco/prata, visor preto, olhos dourados) — só se pedir.",
      contato: "Use o site rflogistica.com.br. Não invente telefones nem números.",
      dados: "Números (kg livres, cidades, datas) só dos FATOS abaixo; espaço é estimado — escreva 'espaço disponível', não prometa quilos exatos se 'espaco' for 'estimado'.",
      formato: "Arte final pronta (PNG ou JPG, quadrado 1080x1080 ou 4:5 1080x1350). A imagem vai do jeito que for enviada.",
    };
    return texto(JSON.stringify({ regras, fatos }, null, 1));
  }
  if (nome === "campanha_ver_semana") {
    const dia = String(a.dia || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return texto("dia inválido (use AAAA-MM-DD)", true);
    const { data, error } = await sb.rpc("campanha_ia_semana", { p_semana: dia });
    if (error) throw new Error("falha ao ler a semana");
    return texto(JSON.stringify({ posts: data }, null, 1));
  }
  if (nome === "campanha_enviar_post") {
    const im = (a.imagem && typeof a.imagem === "object") ? a.imagem as Record<string, unknown> : null;
    const url = im ? String(im.download_url || "") : "";
    if (!/^https:\/\//.test(url)) return texto("imagem não recebida — anexe a arte (envie pelo navegador, no app do celular o arquivo pode não chegar)", true);
    let host = ""; try { host = new URL(url).hostname.toLowerCase(); } catch (_) { host = ""; }
    if (!host || /^[\d.]+$/.test(host) || host.includes(":") || host === "localhost" || /(^|\.)(supabase\.co|supabase\.in|internal|local)$/.test(host)) return texto("endereço da imagem não permitido", true);
    const dia = String(a.dia || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return texto("dia inválido (use AAAA-MM-DD)", true);
    const legenda = String(a.legenda || "").trim().slice(0, 2000), titulo = String(a.titulo || "").trim().slice(0, 70);
    if (!legenda || !titulo) return texto("título e legenda são obrigatórios", true);
    const rr = await fetch(url);
    if (!rr.ok) return texto("não consegui baixar a imagem (" + rr.status + ")", true);
    const tipo = (rr.headers.get("content-type") || String(im?.mime_type || "")).split(";")[0].trim().toLowerCase();
    if (!/^image\/(png|jpe?g|webp)$/.test(tipo)) return texto("a imagem tem que ser PNG ou JPG (veio " + (tipo || "?") + ")", true);
    const buf = new Uint8Array(await rr.arrayBuffer());
    if (buf.length < 5000 || buf.length > 8 * 1024 * 1024) return texto("tamanho da imagem fora do limite (5 KB a 8 MB)", true);
    const ext = tipo.includes("png") ? "png" : tipo.includes("webp") ? "webp" : "jpg";
    const path = "campanhas/ia/" + dia + "/arte-" + origem + "-" + Date.now() + "." + ext;
    const up = await sb.storage.from("documentos").upload(path, buf, { contentType: tipo, upsert: false });
    if (up.error) throw new Error("falha ao guardar a imagem");
    const { data, error } = await sb.rpc("campanha_ia_inserir", { p_dia: dia, p_path: path, p_titulo: titulo, p_legenda: legenda, p_hashtags: String(a.hashtags || "").slice(0, 400), p_origem: origem, p_acesso: acessoId });
    if (error) { await sb.storage.from("documentos").remove([path]); return texto("não registrado: " + (error.message || "erro"), true); }
    return texto(`Post registrado para ${dia.split("-").reverse().join("/")} às 08:00 — AGUARDANDO a aprovação do Renato (${(data as Record<string, unknown>)?.posts_na_semana} post(s) nesta semana). Nada sai antes de ele aprovar a semana no sistema.`);
  }
  return texto("ferramenta desconhecida: " + nome, true);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const caminho = new URL(req.url).pathname;
  if (req.method === "GET" && caminho.includes("/.well-known/oauth-protected-resource")) {
    return resp({ resource: RECURSO, authorization_servers: [SB_URL + "/auth/v1"], bearer_methods_supported: ["header"], resource_name: "RF Sistemas - Estúdio de Vídeo" });
  }
  const negar = (motivo: string) => new Response(JSON.stringify({ erro: motivo }), { status: 401, headers: { ...CORS, "Content-Type": "application/json", "WWW-Authenticate": `Bearer resource_metadata="${META_URL}"` } });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return negar("faça login");
  const { data: ud, error: ue } = await sb.auth.getUser(token);
  const uid = ud?.user?.id;
  if (ue || !uid) return negar("login inválido ou vencido");
  const { data: acesso } = await sb.from("mcp_acessos").select("id,ativo").eq("servidor", SERVIDOR).eq("user_id", uid).maybeSingle();
  if (!acesso || !acesso.ativo) return resp({ erro: "este login não está liberado para o servidor MCP do Estúdio" }, 403);
  if (req.method !== "POST") return resp({ erro: "use POST" }, 405);

  let msg: any;
  try { msg = await req.json(); } catch { return resp({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, 400); }
  if (Array.isArray(msg)) return resp({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "lote não suportado" } }, 400);
  const ua = corta(req.headers.get("user-agent"), 200);
  const log = (o: Record<string, unknown>) => sb.from("mcp_log").insert({ servidor: SERVIDOR, acesso_id: acesso.id, metodo: msg?.method, user_agent: ua, ...o });

  // notificações (sem id) não têm resposta
  if (msg?.id === undefined || msg?.id === null) { await log({ ok: true }); return new Response(null, { status: 202, headers: CORS }); }
  const ok = (result: unknown) => resp({ jsonrpc: "2.0", id: msg.id, result });
  const falha = (code: number, message: string) => resp({ jsonrpc: "2.0", id: msg.id, error: { code, message } });

  try {
    switch (msg.method) {
      case "initialize": {
        const pedida = String(msg.params?.protocolVersion || "");
        const versao = ["2025-11-25", "2025-06-18", "2025-03-26"].includes(pedida) ? pedida : "2025-06-18";
        await log({ ok: true, args: { cliente: msg.params?.clientInfo ?? null, versao: pedida } });
        await sb.from("mcp_acessos").update({ ultimo_uso: new Date().toISOString() }).eq("id", acesso.id);
        return ok({
          protocolVersion: versao,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "RF Sistemas - Estudio", version: VERSAO },
          instructions: "Servidor do Estúdio e das Campanhas da RF Logística. Você pode consultar projetos, deixar sugestões de roteiro e montar a campanha semanal (chame campanha_contexto antes, depois campanha_enviar_post para cada post). Tudo fica pendente até o Renato aprovar. Não há acesso a outros dados da empresa.",
        });
      }
      case "ping": return ok({});
      case "tools/list": await log({ ok: true }); return ok({ tools: FERRAMENTAS });
      case "tools/call": {
        const nome = String(msg.params?.name || "");
        const args = (msg.params?.arguments && typeof msg.params.arguments === "object") ? msg.params.arguments : {};
        const desde = new Date(Date.now() - 3600e3).toISOString();
        const { count } = await sb.from("mcp_log").select("id", { count: "exact", head: true }).eq("acesso_id", acesso.id).eq("metodo", "tools/call").gte("criado_em", desde);
        if ((count ?? 0) >= LIMITE_HORA) { await log({ ferramenta: nome, ok: false, erro: "limite por hora" }); return ok(texto("Limite de chamadas por hora atingido. Tente mais tarde.", true)); }
        const origem = /openai|chatgpt/i.test(ua) ? "joana" : /claude|anthropic/i.test(ua) ? "claude" : "ia_externa";
        const r = await executar(nome, args, acesso.id, origem);
        await log({ ferramenta: nome, args: nome === "estudio_sugerir_roteiro" || nome === "campanha_enviar_post" ? { titulo: args.titulo, dia: args.dia } : args, ok: !r.isError, erro: r.isError ? r.content[0].text : null });
        return ok(r);
      }
      default:
        await log({ ok: false, erro: "método não suportado" });
        return falha(-32601, "método não suportado: " + msg.method);
    }
  } catch (e) {
    await log({ ok: false, erro: corta(String(e), 300) });
    return falha(-32603, "erro interno");
  }
});
