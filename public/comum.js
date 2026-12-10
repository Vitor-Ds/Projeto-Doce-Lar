const $ = (seletor) => document.querySelector(seletor);
const campos = (form) => Object.fromEntries(new FormData(form));

async function api(metodo, url, corpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  });
  const dados = r.status === 204 ? null : await r.json();
  if (!r.ok) {
    const erro = new Error(dados.erro);
    erro.status = r.status;
    throw erro;
  }
  return dados;
}

function avisar(texto, erro = false) {
  $('#aviso').textContent = texto;
  $('#aviso').className = erro ? 'erro' : 'ok';
}

// Executa uma ação e mostra o erro da API, se houver
const tentar = (acao) => async (e) => {
  e?.preventDefault();
  avisar('');
  try {
    await acao(e);
  } catch (err) {
    avisar(err.message, true);
    // 401 fora da página de login = sessão expirada (a função existe só no index)
    if (err.status === 401 && typeof sessaoExpirou === 'function') sessaoExpirou();
  }
};

function criar(tag, texto, pai, classe) {
  const el = document.createElement(tag);
  el.textContent = texto;
  if (classe) el.className = classe;
  pai.append(el);
  return el;
}