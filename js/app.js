let categoriaAtual = "todos";
let listaEventos = [];

async function carregarEventos() {
  try {
    const dadosBanco = await supabaseApi.listarEventos();
    listaEventos = [...dadosBanco];
  } catch (err) {
    console.error("Erro ao carregar eventos:", err);
    listaEventos = [];
  }
  renderEventos();
}

function getMenorPreco(lotes) {
  if (!lotes || lotes.length === 0) return "Grátis";
  const menor = Math.min(...lotes.map(l => Number(l.preco)));
  return menor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function renderEventos() {
  const busca = document.getElementById("searchInput").value.toLowerCase().trim();
  const estado = document.getElementById("stateSelect").value;
  const grid = document.getElementById("eventsGrid");

  const filtrados = listaEventos.filter(ev => {
    const matchCat = categoriaAtual === "todos" || ev.categoria === categoriaAtual;
    const matchEstado = estado === "" || ev.estado === estado;
    const matchTexto =
      ev.titulo.toLowerCase().includes(busca) ||
      ev.cidade.toLowerCase().includes(busca) ||
      ev.local.toLowerCase().includes(busca);

    return matchCat && matchEstado && matchTexto;
  });

  if (filtrados.length === 0) {
    grid.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:48px 20px; background:#fff; border-radius:18px; border:1px solid #e2e8f0;">
        <h3 style="margin-bottom:6px;">Nenhum evento encontrado</h3>
        <p style="color:#64748b; font-size:14px;">Tente buscar por outra cidade ou limpar os filtros.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtrados.map(ev => `
    <article class="event-card">
      <div>
        <div class="event-cover">
          <img src="${ev.imagem}" alt="${ev.titulo}" loading="lazy" />
          <span class="event-date-badge">${ev.data_texto}</span>
          <span class="event-cat-badge">${ev.categoria}</span>
        </div>
        <div class="event-body">
          <div class="event-loc">📍 ${ev.cidade} — ${ev.estado}</div>
          <h3 class="event-title">${ev.titulo}</h3>
          <p class="event-venue">${ev.local}</p>
        </div>
      </div>
      <div class="event-footer">
        <div class="event-price">
          <small>A partir de</small>
          <strong>${getMenorPreco(ev.lotes)}</strong>
        </div>
        <a href="evento.html?id=${ev.id}" class="btn btn-primary btn-sm">Comprar Ingresso</a>
      </div>
    </article>
  `).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("searchInput").addEventListener("input", renderEventos);
  document.getElementById("stateSelect").addEventListener("change", renderEventos);

  document.querySelectorAll(".pill").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".pill").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      categoriaAtual = btn.dataset.cat;
      renderEventos();
    });
  });

  carregarEventos();
});