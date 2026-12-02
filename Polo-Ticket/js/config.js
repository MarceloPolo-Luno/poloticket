const SUPABASE_URL = "https://" + "vfrhqxkiaqoldubepath" + ".supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_5xwxJSNzidZeakjMsmOP8A_Qjah8Ms9";

const supabaseApi = {
  headers: {
    "apikey": SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
    "Prefer": "return=representation"
  },

  async uploadImagem(arquivo) {
    const extensao = arquivo.name.split(".").pop() || "jpg";
    const nomeArquivo = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${extensao}`;

    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/eventos/${nomeArquivo}`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": arquivo.type || "image/jpeg"
      },
      body: arquivo
    });

    if (!res.ok) throw new Error("Falha no envio da foto: " + (await res.text()));
    return `${SUPABASE_URL}/storage/v1/object/public/eventos/${nomeArquivo}`;
  },

  async listarEventos() {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/eventos?select=*,lotes(*)&order=created_at.desc`, {
      headers: this.headers
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  },

  async buscarEvento(id) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/eventos?id=eq.${id}&select=*,lotes(*)`, {
      headers: this.headers
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    return data[0] || null;
  },

  async criarEventoComLote(evento, lote) {
    const resEv = await fetch(`${SUPABASE_URL}/rest/v1/eventos`, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify(evento)
    });
    if (!resEv.ok) throw new Error(await resEv.text());
    const [evCriado] = await resEv.json();

    const resLote = await fetch(`${SUPABASE_URL}/rest/v1/lotes`, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({ ...lote, evento_id: evCriado.id })
    });
    if (!resLote.ok) throw new Error(await resLote.text());
    return evCriado;
  },

  async salvarIngressos(listaIngressos) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/ingressos`, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify(listaIngressos)
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  },

  async listarIngressos() {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/ingressos?select=*&order=comprado_em.desc`, {
      headers: this.headers
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  },

  async validarCheckin(codigo) {
    const resBusca = await fetch(`${SUPABASE_URL}/rest/v1/ingressos?codigo=eq.${encodeURIComponent(codigo)}&select=*`, {
      headers: this.headers
    });
    if (!resBusca.ok) throw new Error(await resBusca.text());
    const [ingresso] = await resBusca.json();

    if (!ingresso) return { status: "invalido" };
    if (ingresso.status !== "valido") return { status: "usado", ingresso };

    const resUpd = await fetch(`${SUPABASE_URL}/rest/v1/ingressos?codigo=eq.${encodeURIComponent(codigo)}`, {
      method: "PATCH",
      headers: this.headers,
      body: JSON.stringify({ status: "usado" })
    });
    if (!resUpd.ok) throw new Error(await resUpd.text());
    return { status: "liberado", ingresso };
  }
};

const EVENTOS_DEMO = [
  {
    id: "evt-1",
    titulo: "Sunset Verão Itapoá — Edição Pé na Areia",
    categoria: "Festivais",
    data_texto: "SÁB, 16 JAN • 16:00",
    local: "Arena Pontal do Norte",
    cidade: "Itapoá",
    estado: "SC",
    imagem: "https://unsplash.com",
    lotes: [
      { id: "l1", nome: "Pista 1º Lote", preco: 90.00, disponivel: 120 },
      { id: "l2", nome: "Área VIP Open Bar", preco: 220.00, disponivel: 45 }
    ]
  }
];