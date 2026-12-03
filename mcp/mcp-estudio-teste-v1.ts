// mcp-estudio-teste v1 (02/12/2026) — servidor MCP de TESTE do Estúdio de Vídeo (RF Sistemas)
// Objetivo: testar o que o ChatGPT (Joana) consegue fazer via MCP no plano dela.
// Regras: só consulta ao Estúdio + 1 escrita inofensiva (sugestão de roteiro como rascunho pendente).
// Nada de banco genérico, nada de chaves, nada publicado. Toda chamada vai para mcp_log.
// Acesso: chave secreta no fim do endereço (/mcp-estudio-teste/<chave>), conferida por hash em mcp_acessos.
// Desligar: update mcp_acessos set ativo=false where id=...
import { createClient } from "npm:@supabase/supabase-js@2";

const SERVIDOR = "mcp-estudio-teste";
const VERSAO = "1.0.0";
const LIMITE_HORA = 60;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, mcp-session-id, mcp-protocol-version, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (obj: unknown, st = 200) => new Response(obj == null ? null : JSON.stringify(obj), { status: st, headers: { ...CORS, "Content-Type": "application/json" } });

async function sha256(t: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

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
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const corta = (s: unknown, n: number) => { const t = String(s ?? ""); return t.length > n ? t.slice(0, n) + "…" : t; };
const texto = (t: string, erro = false) => ({ content: [{ type: "text", text: t }], isError: erro });

async function executar(nome: string, a: Record<string, unknown>, acessoId: number) {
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
    const { data, error } = await sb.from("estudio_sugestoes").insert({ origem: "joana", acesso_id: acessoId, projeto_id: pid, titulo, roteiro, observacao: a.observacao ? String(a.observacao).slice(0, 1000) : null }).select("id").single();
    if (error) throw new Error("falha ao gravar sugestão");
    return texto(`Sugestão nº ${data.id} registrada como PENDENTE. Ela só vira projeto/vídeo depois que o Renato aprovar no sistema.`);
  }
  return texto("ferramenta desconhecida: " + nome, true);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const partes = new URL(req.url).pathname.split("/").filter(Boolean);
  const chave = partes[partes.length - 1] === SERVIDOR ? "" : partes[partes.length - 1] || "";
  if (!chave) return resp({ erro: "não autorizado" }, 401);
  const { data: acesso } = await sb.from("mcp_acessos").select("id,ativo").eq("servidor", SERVIDOR).eq("token_hash", await sha256(chave)).maybeSingle();
  if (!acesso || !acesso.ativo) return resp({ erro: "não autorizado" }, 401);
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
          serverInfo: { name: "RF Sistemas - Estudio (teste)", version: VERSAO },
          instructions: "Servidor de TESTE do Estúdio de Vídeo da RF Logística. Você pode consultar projetos e deixar sugestões de roteiro, que ficam pendentes até o Renato aprovar. Não há acesso a outros dados da empresa.",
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
        const r = await executar(nome, args, acesso.id);
        await log({ ferramenta: nome, args: nome === "estudio_sugerir_roteiro" ? { titulo: args.titulo } : args, ok: !r.isError, erro: r.isError ? r.content[0].text : null });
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
