function renderizarListaIngressos(ingressos, mensagemVazia) {
  const container = document.getElementById("ticketsList");

  if (!ingressos || ingressos.length === 0) {
    container.innerHTML = `
      <div class="box-card" style="text-align:center; padding:42px 24px;">
        <div style="font-size:40px; margin-bottom:10px;">🎟️</div>
        <h3 style="margin-bottom:8px;">${mensagemVazia}</h3>
        <p style="color:#64748b; font-size:14px; margin-bottom:20px;">Confira o CPF digitado ou explore os próximos eventos disponíveis.</p>
        <a href="index.html" class="btn btn-primary btn-md">Explorar Eventos</a>
      </div>
    `;
    return;
  }

  container.innerHTML = ingressos.map((ing) => {
    const isPendente = ing.status === "pendente";
    const isValido = ing.status === "valido";

    let badgeClass = "status-usado";
    let badgeText = "❌ Já Utilizado";
    if (isPendente) {
      badgeClass = "status-pendente";
      badgeText = "⏳ Aguardando Pagamento Pix";
    } else if (isValido) {
      badgeClass = "status-valido";
      badgeText = "✅ Válido para Entrada";
    }

    const qrImgUrl = "https://quickchart.io" + `/qr?text=${encodeURIComponent(ing.codigo)}&size=150&margin=1`;

    const ladoDireito = isPendente
      ? `
        <div class="ticket-qr-side">
          <div style="padding:18px; background:#fef3c7; border-radius:14px; color:#b45309; font-size:12px; font-weight:700; text-align:center;">
            🔒 QR Code bloqueado<br/><span style="font-weight:500;">Conclua o Pix para liberar sua entrada</span>
          </div>
          <div class="ticket-code" style="margin-top:10px; opacity:0.6;">${ing.codigo}</div>
        </div>
      `
      : `
        <div class="ticket-qr-side">
          <div class="qr-box">
            <img src="${qrImgUrl}" alt="QR Code ${ing.codigo}" width="130" height="130" style="display:block;" />
          </div>
          <div class="ticket-code">${ing.codigo}</div>
          <small style="color:#64748b; font-size:11px;">Escaneie na portaria</small>
        </div>
      `;

    return `
      <article class="ticket-card">
        <div class="ticket-main">
          <span class="ticket-status ${badgeClass}">${badgeText}</span>
          <h2 class="ticket-event-title">${ing.evento_titulo}</h2>
          <div class="ticket-lote">${ing.lote_nome}</div>
          <div class="ticket-details">
            <span>📅 ${ing.evento_data}</span>
            <span>📍 ${ing.evento_local}</span>
            <span>👤 Titular: <strong>${ing.comprador}</strong> (CPF: ${ing.cpf})</span>
          </div>
        </div>
        ${ladoDireito}
      </article>
    `;
  }).join("");
}

async function buscarPorCpf(cpfDigitado) {
  const apenasNumeros = cpfDigitado.replace(/\D/g, "");
  if (apenasNumeros.length < 11) {
    alert("Digite os 11 números do seu CPF.");
    return;
  }

  const formatado = apenasNumeros.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  localStorage.setItem("polo_ultimo_cpf", formatado);

  const container = document.getElementById("ticketsList");
  container.innerHTML = `<p style="text-align:center; color:#64748b; padding:24px;">Buscando seus ingressos...</p>`;

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/ingressos?or=(cpf.eq.${encodeURIComponent(apenasNumeros)},cpf.eq.${encodeURIComponent(formatado)})&select=*&order=comprado_em.desc`,
      { headers: supabaseApi.headers }
    );
    if (!res.ok) throw new Error(await res.text());
    const lista = await res.json();
    renderizarListaIngressos(lista, "Nenhum ingresso encontrado para este CPF");
  } catch (err) {
    console.error(err);
    renderizarListaIngressos([], "Erro ao buscar ingressos");
  }
}

async function buscarPorCodigo(codigo) {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/ingressos?codigo=eq.${encodeURIComponent(codigo)}&select=*`,
      { headers: supabaseApi.headers }
    );
    if (!res.ok) throw new Error(await res.text());
    const lista = await res.json();
    if (lista.length > 0 && lista[0].cpf) {
      document.getElementById("searchCpfInput").value = lista[0].cpf;
      await buscarPorCpf(lista[0].cpf);
    } else {
      renderizarListaIngressos(lista, "Ingresso não encontrado");
    }
  } catch (err) {
    console.error(err);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const codeUrl = params.get("code");
  const cpfSalvo = localStorage.getItem("polo_ultimo_cpf");

  if (codeUrl) {
    buscarPorCodigo(codeUrl);
  } else if (cpfSalvo) {
    document.getElementById("searchCpfInput").value = cpfSalvo;
    buscarPorCpf(cpfSalvo);
  } else {
    renderizarListaIngressos([], "Informe seu CPF acima para visualizar seus ingressos");
  }

  document.getElementById("searchTicketForm").addEventListener("submit", (e) => {
    e.preventDefault();
    buscarPorCpf(document.getElementById("searchCpfInput").value);
  });
});