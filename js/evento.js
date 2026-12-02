let eventoAtual = null;
let quantidades = {};
let metodoPagamento = "PIX";
const TAXA_PERCENTUAL = 0.08;

function formatBRL(val) {
  return Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

async function buscarEventoPorId(id) {
  if (id && !id.startsWith("evt-")) {
    try {
      const ev = await supabaseApi.buscarEvento(id);
      if (ev) return ev;
    } catch (err) {
      console.error(err);
    }
  }
  return EVENTOS_DEMO.find(e => e.id === id) || EVENTOS_DEMO[0];
}

function atualizarTotais() {
  let subtotal = 0;
  let totalQtd = 0;

  eventoAtual.lotes.forEach(lote => {
    const qtd = quantidades[lote.id] || 0;
    subtotal += qtd * Number(lote.preco);
    totalQtd += qtd;
  });

  const taxa = subtotal * TAXA_PERCENTUAL;
  const total = subtotal + taxa;

  document.getElementById("subtotalVal").textContent = formatBRL(subtotal);
  document.getElementById("feeVal").textContent = formatBRL(taxa);
  document.getElementById("totalVal").textContent = formatBRL(total);
  document.getElementById("btnBuy").disabled = totalQtd === 0;
}

function alterarQtd(loteId, delta, maxDisp) {
  const atual = quantidades[loteId] || 0;
  const novo = Math.max(0, Math.min(maxDisp, atual + delta));
  quantidades[loteId] = novo;
  document.getElementById(`qty-${loteId}`).textContent = novo;
  atualizarTotais();
}

function renderDetalhes() {
  document.getElementById("evCover").src = eventoAtual.imagem;
  document.getElementById("evCat").textContent = eventoAtual.categoria;
  document.getElementById("evTitle").textContent = eventoAtual.titulo;
  document.getElementById("evDate").textContent = `📅 ${eventoAtual.data_texto}`;
  document.getElementById("evLocation").textContent = `📍 ${eventoAtual.local} — ${eventoAtual.cidade} (${eventoAtual.estado})`;

  const container = document.getElementById("lotesContainer");
  container.innerHTML = eventoAtual.lotes.map(lote => `
    <div class="lote-item">
      <div>
        <div class="lote-name">${lote.nome}</div>
        <div class="lote-price">${formatBRL(lote.preco)} <small style="color:#64748b; font-weight:500;">(+ 8% taxa)</small></div>
        <div class="lote-stock">${lote.disponivel} disponíveis</div>
      </div>
      <div class="qty-control">
        <button type="button" class="qty-btn" onclick="alterarQtd('${lote.id}', -1, ${lote.disponivel})">−</button>
        <span class="qty-val" id="qty-${lote.id}">0</span>
        <button type="button" class="qty-btn" onclick="alterarQtd('${lote.id}', 1, ${lote.disponivel})">+</button>
      </div>
    </div>
  `).join("");
}

function iniciarMonitoramentoPagamento(paymentId, primeiroCodigo) {
  const statusEl = document.getElementById("pixStatusText");
  const intervalo = setInterval(async () => {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/ingressos?asaas_payment_id=eq.${encodeURIComponent(paymentId)}&select=status`,
        { headers: supabaseApi.headers }
      );
      const lista = await res.json();

      if (lista.length > 0 && lista[0].status === "valido") {
        clearInterval(intervalo);
        statusEl.style.color = "#15803d";
        statusEl.textContent = "✅ Pagamento confirmado! Abrindo seu ingresso...";
        setTimeout(() => {
          window.location.href = `ingresso.html?code=${primeiroCodigo}`;
        }, 1200);
      }
    } catch (err) {
      console.error("Erro ao checar status Pix:", err);
    }
  }, 4000);
}

function selecionarMetodo(metodo) {
  metodoPagamento = metodo;
  const tabPix = document.getElementById("tabPix");
  const tabCard = document.getElementById("tabCard");
  const cardBox = document.getElementById("cardFieldsBox");
  const btnBuy = document.getElementById("btnBuy");

  if (metodo === "PIX") {
    tabPix.className = "btn btn-primary btn-sm";
    tabPix.style = "justify-content:center;";
    tabCard.className = "btn btn-outline btn-sm";
    tabCard.style = "color:#334155; border-color:#cbd5e1; justify-content:center;";
    cardBox.style.display = "none";
    btnBuy.textContent = "💠 Pagar com Pix Instantâneo";
  } else {
    tabCard.className = "btn btn-primary btn-sm";
    tabCard.style = "justify-content:center;";
    tabPix.className = "btn btn-outline btn-sm";
    tabPix.style = "color:#334155; border-color:#cbd5e1; justify-content:center;";
    cardBox.style.display = "block";
    btnBuy.textContent = "💳 Finalizar Compra no Cartão";
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  eventoAtual = await buscarEventoPorId(params.get("id"));
  renderDetalhes();

  document.getElementById("tabPix").addEventListener("click", () => selecionarMetodo("PIX"));
  document.getElementById("tabCard").addEventListener("click", () => selecionarMetodo("CARD"));

  document.getElementById("btnCopyPix").addEventListener("click", () => {
    const input = document.getElementById("pixCopyInput");
    input.select();
    navigator.clipboard.writeText(input.value);
    document.getElementById("btnCopyPix").textContent = "Copiado!";
  });

  document.getElementById("checkoutForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("btnBuy");
    btn.disabled = true;
    btn.textContent = metodoPagamento === "PIX" ? "Gerando cobrança Pix..." : "Processando cartão...";

    const comprador = document.getElementById("buyerName").value.trim();
    const email = document.getElementById("buyerEmail").value.trim();
    const cpf = document.getElementById("buyerCpf").value.trim();

    const isEventoBanco = !String(eventoAtual.id).startsWith("evt-");
    if (!isEventoBanco) {
      alert("Este é um evento de demonstração e não aceita pagamentos reais.");
      btn.disabled = false;
      selecionarMetodo(metodoPagamento);
      return;
    }

    // Envia APENAS os IDs dos lotes e quantidades (o servidor calcula preços e taxas)
    const itens = [];
    eventoAtual.lotes.forEach(lote => {
      const qtd = quantidades[lote.id] || 0;
      if (qtd > 0) {
        itens.push({ lote_id: lote.id, quantidade: qtd });
      }
    });

    if (itens.length === 0) return;

    try {
      if (metodoPagamento === "PIX") {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/criar-pix`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": SUPABASE_ANON_KEY,
            "Authorization": `Bearer ${SUPABASE_ANON_KEY}`
          },
          body: JSON.stringify({ comprador, email, cpf, itens })
        });

        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || "Falha ao gerar Pix.");

        document.getElementById("pixQrImg").src = `data:image/png;base64,${data.qrCodeBase64}`;
        document.getElementById("pixCopyInput").value = data.copiaECola;
        document.getElementById("pixModal").classList.add("active");

        iniciarMonitoramentoPagamento(data.paymentId, data.primeiroCodigo);
      } else {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/criar-cartao`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": SUPABASE_ANON_KEY,
            "Authorization": `Bearer ${SUPABASE_ANON_KEY}`
          },
          body: JSON.stringify({
            comprador,
            email,
            cpf,
            telefone: document.getElementById("buyerPhone").value.trim(),
            cep: document.getElementById("buyerCep").value.trim(),
            numeroEndereco: document.getElementById("buyerNum").value.trim(),
            cartaoNome: document.getElementById("cardHolder").value.trim(),
            cartaoNumero: document.getElementById("cardNumber").value.trim(),
            cartaoMes: document.getElementById("cardMonth").value.trim(),
            cartaoAno: document.getElementById("cardYear").value.trim(),
            cartaoCvv: document.getElementById("cardCvv").value.trim(),
            parcelas: document.getElementById("cardInstallments").value,
            itens
          })
        });

        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || "Cartão recusado.");

        alert("✅ Pagamento no cartão aprovado! Seu ingresso já está liberado.");
        window.location.href = `ingresso.html?code=${data.primeiroCodigo}`;
      }
    } catch (err) {
      alert("Erro no pagamento: " + err.message);
      btn.disabled = false;
      selecionarMetodo(metodoPagamento);
    }
  });
});