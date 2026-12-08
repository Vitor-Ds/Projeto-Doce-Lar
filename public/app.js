const $ = (seletor) => document.querySelector(seletor);
let usuario = null;

async function api(metodo, url, corpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  });
  const dados = r.status === 204 ? null : await r.json();
  if (!r.ok) {
    if (r.status === 401) { usuario = null; mostrarTela(); }
    throw new Error(dados.erro);
  }
  return dados;
}

function avisar(texto, erro = false) {
  $('#aviso').textContent = texto;
  $('#aviso').className = erro ? 'erro' : '';
}

// Executa uma ação e mostra o erro da API, se houver
const tentar = (acao) => async (e) => {
  e?.preventDefault();
  avisar('');
  try { await acao(e); } catch (err) { avisar(err.message, true); }
};

function criar(tag, texto, pai) {
  const el = document.createElement(tag);
  el.textContent = texto;
  pai.append(el);
  return el;
}

function mostrarTela() {
  $('#quem').textContent = usuario ? `Olá, ${usuario.nome}` : '';
  $('#sair').hidden = !usuario;
  $('#acesso').hidden = !!usuario;
  $('#admin').hidden = usuario?.papel !== 'admin';
  $('#area-pedidos').hidden = !usuario;
}

async function carregar() {
  mostrarTela();
  const animais = await api('GET', '/api/animais');
  $('#animais').replaceChildren();
  for (const a of animais) {
    const card = criar('article', '', $('#animais'));
    criar('h3', a.nome, card);
    criar('p', `${a.especie}, ${a.idade} ano(s). ${a.descricao || ''}`, card);
    criar('p', a.disponivel ? 'Disponível' : 'Adotado', card);

    if (usuario && a.disponivel) {
      const campo = criar('input', '', card);
      campo.placeholder = 'Por que quer adotar?';
      criar('button', 'Pedir adoção', card).onclick = tentar(async () => {
        await api('POST', '/api/pedidos', { animal_id: a.id, mensagem: campo.value });
        await carregar();
        avisar('Pedido enviado!');
      });
    }
    if (usuario?.papel === 'admin') {
      criar('button', 'Editar', card).onclick = () => {
        const f = $('#animal').elements;
        f.animalId.value = a.id;
        for (const c of ['nome', 'especie', 'idade', 'descricao']) f[c].value = a[c] ?? '';
        f.nome.focus();
      };
      criar('button', 'Excluir', card).onclick = tentar(async () => {
        if (!confirm(`Excluir ${a.nome}?`)) return;
        await api('DELETE', `/api/animais/${a.id}`);
        await carregar();
        avisar('Animal excluído');
      });
    }
  }
  if (usuario) await carregarPedidos();
}

async function carregarPedidos() {
  const pedidos = await api('GET', '/api/pedidos');
  $('#pedidos').replaceChildren();
  for (const p of pedidos) {
    const card = criar('article', '', $('#pedidos'));
    criar('h3', `${p.animal}: ${p.status}`, card);
    criar('p', `${p.solicitante}: ${p.mensagem}`, card);
    if (usuario.papel === 'admin' && p.status === 'pendente') {
      for (const [rotulo, status] of [['Aprovar', 'aprovado'], ['Recusar', 'recusado']]) {
        criar('button', rotulo, card).onclick = tentar(async () => {
          await api('PATCH', `/api/pedidos/${p.id}`, { status });
          await carregar();
        });
      }
    }
  }
}

const campos = (form) => Object.fromEntries(new FormData(form));

$('#login').onsubmit = tentar(async (e) => {
  const form = e.target;
  usuario = await api('POST', '/api/sessoes', campos(form));
  form.reset();
  await carregar();
});

$('#cadastro').onsubmit = tentar(async (e) => {
  const form = e.target;
  await api('POST', '/api/usuarios', campos(form));
  form.reset();
  avisar('Conta criada! Agora faça login.');
});

$('#animal').onsubmit = tentar(async (e) => {
  const form = e.target;
  const { animalId, ...dados } = campos(form);
  dados.idade = dados.idade === '' ? null : Number(dados.idade);
  if (animalId) await api('PUT', `/api/animais/${animalId}`, dados);
  else await api('POST', '/api/animais', dados);
  form.reset();
  form.elements.animalId.value = '';
  await carregar();
  avisar('Animal salvo');
});

// "Limpar" também esquece o animal que estava em edição
$('#animal').onreset = (e) => { e.target.elements.animalId.value = ''; };

$('#sair').onclick = tentar(async () => {
  await api('DELETE', '/api/sessoes');
  usuario = null;
  $('#animal').reset();
  await carregar();
});

// Ao abrir a página, verifica se já existe sessão
tentar(async () => {
  const r = await fetch('/api/sessoes');
  if (r.ok) usuario = await r.json();
  await carregar();
})();