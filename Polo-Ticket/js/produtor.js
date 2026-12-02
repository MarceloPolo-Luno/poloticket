let html5QrScanner = null;
let cameraAtiva = false;
let bloqueioLeitura = false;
let modoCadastro = false;

function formatarDataHoraEvento(dataISO, horaTexto) {
  const diasSemana = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  const meses = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  const dataObj = new Date(ano, mes - 1, dia);
  return `${diasSemana[dataObj.getDay()]}, ${String(dia).padStart(2, "0")} ${meses[mes - 1]} • ${horaTexto}`;
}

function verificarSessao() {
  const token = localStorage.getItem("polo_produtor_token");
  document.getElementById("loginSection").style.display = token ? "none" : "block";
  document.getElementById("dashboardSection").style.display = token ? "grid" : "none";
  document.getElementById("btnLogout").style.display = token ? "inline-flex" : "none";
}

function alternarModoAuth(criarConta) {
  modoCadastro = criarConta;
  const tabLogin = document.getElementById("tabLoginMode");
  const tabSignup = document.getElementById("tabSignupMode");
  const fieldName = document.getElementById("fieldOrgName");
  const title = document.getElementById("authTitle");
  const subtitle = document.getElementById("authSubtitle");
  const btn = document.getElementById("btnLogin");

  if (criarConta) {
    tabSignup.className = "btn btn-primary btn-sm";
    tabSignup.style = "justify-content:center;";
    tabLogin.className = "btn btn-outline btn-sm";
    tabLogin.style = "color:#334155; border-color:#cbd5e1; justify-content:center;";
    fieldName.style.display = "block";
    title.textContent = "Criar Conta de Organizador";
    subtitle.textContent = "Cadastre-se para publicar seus eventos e gerenciar a portaria.";
    btn.textContent = "Cadastrar e Acessar Painel";
  } else {
    tabLogin.className = "btn btn-primary btn-sm";
    tabLogin.style = "justify-content:center;";
    tabSignup.className = "btn btn-outline btn-sm";
    tabSignup.style = "color:#334155; border-color:#cbd5e1; justify-content:center;";
    fieldName.style.display = "none";
    title.textContent = "Entrar no Painel";
    subtitle.textContent = "Use seu e-mail e senha de organizador.";
    btn.textContent = "Entrar no Painel";
  }
}

async function processarValidacaoPortaria(codigo) {
  const resultBox = document.getElementById("checkinResult");
  try {
    const res = await supabaseApi.validarCheckin(codigo);
    if (res.status === "invalido") {
      resultBox.className = "checkin-result checkin-err";
      resultBox.innerHTML = `<strong>⚠️ CÓDIGO INVÁLIDO!</strong><br/>Nenhum ingresso encontrado com o código <strong>${codigo}</strong>.`;
    } else if (res.status === "usado") {
      resultBox.className = "checkin-result checkin-err";
      resultBox.innerHTML = `<strong>❌ BLOQUEADO!</strong><br/>O ingresso de <strong>${res.ingresso.comprador}</strong> já foi utilizado ou está pendente!`;
    } else {
      resultBox.className = "checkin-result checkin-ok";
      resultBox.innerHTML = `<strong>✅ ENTRADA LIBERADA!</strong><br/>Titular: <strong>${res.ingresso.comprador}</strong><br/>Setor: ${res.ingresso.lote_nome}`;
      document.getElementById("ticketCodeInput").value = "";
    }
  } catch (err) {
    resultBox.className = "checkin-result checkin-err";
    resultBox.innerHTML = `<strong>Erro na verificação:</strong> ${err.message}`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  verificarSessao();

  document.getElementById("tabLoginMode").addEventListener("click", () => alternarModoAuth(false));
  document.getElementById("tabSignupMode").addEventListener("click", () => alternarModoAuth(true));

  const inputData = document.getElementById("evDataCalendario");
  if (inputData) inputData.min = new Date().toISOString().split("T")[0];

  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("btnLogin");
    btn.disabled = true;
    btn.textContent = modoCadastro ? "Criando conta..." : "Verificando...";

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPass").value;
    const nomeOrg = document.getElementById("signupName").value.trim();

    try {
      const endpoint = modoCadastro
        ? `${SUPABASE_URL}/auth/v1/signup`
        : `${SUPABASE_URL}/auth/v1/token?grant_type=password`;

      const payload = modoCadastro
        ? { email, password, data: { nome_organizador: nomeOrg } }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "apikey": SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error_description || data.msg || "Não foi possível entrar.");

      const token = data.access_token || (data.session && data.session.access_token);
      if (!token) {
        alert("✅ Conta criada! Agora clique em 'Entrar' com seu e-mail e senha.");
        alternarModoAuth(false);
        return;
      }

      localStorage.setItem("polo_produtor_token", token);
      verificarSessao();
    } catch (err) {
      alert("Atenção: " + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = modoCadastro ? "Cadastrar e Acessar Painel" : "Entrar no Painel";
    }
  });

  document.getElementById("btnLogout").addEventListener("click", () => {
    localStorage.removeItem("polo_produtor_token");
    if (html5QrScanner && cameraAtiva) html5QrScanner.stop().catch(() => {});
    verificarSessao();
  });

  const fileInput = document.getElementById("evImagemFile");
  const previewImg = document.getElementById("evPreview");

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (file) {
      previewImg.src = URL.createObjectURL(file);
      previewImg.style.display = "block";
    } else {
      previewImg.style.display = "none";
    }
  });

  document.getElementById("createEventForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type='submit']");
    btn.disabled = true;
    btn.textContent = "Enviando foto e publicando...";

    try {
      let imgUrl = "https://unsplash.com";
      const file = fileInput.files[0];
      if (file) imgUrl = await supabaseApi.uploadImagem(file);

      const dataFormatada = formatarDataHoraEvento(
        document.getElementById("evDataCalendario").value,
        document.getElementById("evHoraRelogio").value
      );

      const novoEvento = {
        titulo: document.getElementById("evTitulo").value.trim(),
        categoria: document.getElementById("evCategoria").value,
        data_texto: dataFormatada,
        local: document.getElementById("evLocal").value.trim(),
        cidade: document.getElementById("evCidade").value.trim(),
        estado: document.getElementById("evEstado").value,
        imagem: imgUrl,
        produtor_wallet_id: document.getElementById("evWallet").value.trim() || null,
        taxa_plataforma: 8.00
      };

      const loteInfo = {
        nome: document.getElementById("loteNome").value.trim(),
        preco: Number(document.getElementById("lotePreco").value),
        disponivel: Number(document.getElementById("loteQtd").value)
      };

      await supabaseApi.criarEventoComLote(novoEvento, loteInfo);
      alert("✅ Evento publicado na nuvem com sua foto!");
      window.location.href = "index.html";
    } catch (err) {
      alert("Erro ao publicar evento: " + err.message);
      btn.disabled = false;
      btn.textContent = "🚀 Publicar Evento Agora";
    }
  });

  const btnCam = document.getElementById("btnToggleCamera");
  const readerBox = document.getElementById("qrReaderBox");

  btnCam.addEventListener("click", async () => {
    if (typeof Html5Qrcode === "undefined") {
      alert("Biblioteca de câmera não carregada. Verifique sua conexão.");
      return;
    }

    if (!cameraAtiva) {
      readerBox.style.display = "block";
      btnCam.textContent = "⏹️ Fechar Câmera";
      html5QrScanner = new Html5Qrcode("qrReaderBox");

      try {
        await html5QrScanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText) => {
            if (bloqueioLeitura) return;
            bloqueioLeitura = true;
            const codigoLido = decodedText.trim().toUpperCase();
            document.getElementById("ticketCodeInput").value = codigoLido;
            await processarValidacaoPortaria(codigoLido);
            setTimeout(() => { bloqueioLeitura = false; }, 2500);
          }
        );
        cameraAtiva = true;
      } catch (err) {
        alert("Não foi possível acessar a câmera: " + err);
        readerBox.style.display = "none";
        btnCam.textContent = "📷 Abrir Câmera para Ler QR Code";
      }
    } else {
      await html5QrScanner.stop();
      readerBox.style.display = "none";
      btnCam.textContent = "📷 Abrir Câmera para Ler QR Code";
      cameraAtiva = false;
    }
  });

  document.getElementById("checkinForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const codigo = document.getElementById("ticketCodeInput").value.trim().toUpperCase();
    await processarValidacaoPortaria(codigo);
  });
});