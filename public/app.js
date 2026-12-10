const $ = (seletor) => document.querySelector(seletor);
const campos = (form) => Object.fromEntries(new FormData(form));
let usuario = null;

async function api(metodo, url, corpo) {
  // Com FormData (upload de foto) o navegador define o Content-Type sozinho
  const ehForm = corpo instanceof FormData;
  const r = await fetch(url, {
    method: metodo,
    headers: ehForm || !corpo ? {} : { 'Content-Type': 'application/json' },
    body: ehForm ? corpo : corpo && JSON.stringify(corpo),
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
    // 401 estando logado = sessão expirou: volta para a tela de acesso
    if (err.status === 401 && usuario) {
      usuario = null;
      carregar();
    }
  }
};

function criar(tag, texto, pai, classe) {
  const el = document.createElement(tag);
  el.textContent = texto;
  if (classe) el.className = classe;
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
  if (animais.length === 0) criar('p', 'Nenhum animal cadastrado ainda.', $('#animais'));

  for (const a of animais) {
    const card = criar('article', '', $('#animais'));

    const especie = a.especie.trim().toLowerCase();
    const foto = criar('img', '', card);
    foto.src = a.foto || `img/${['cachorro', 'gato'].includes(especie) ? especie : 'outro'}.jpg`;
    foto.alt = `Foto de ${a.nome}`;
    foto.onerror = () => foto.remove();

    criar('h3', a.nome, card);
    criar('p', `${a.especie}, ${a.idade} ano(s)`, card, 'detalhe');
    if (a.descricao) criar('p', a.descricao, card);
    criar('span', a.disponivel ? 'Disponível' : 'Adotado', card, `selo ${a.disponivel ? 'aprovado' : 'recusado'}`);

    if (usuario && a.disponivel) {
      const campo = criar('input', '', card);
      campo.placeholder = 'Por que quer adotar?';
      campo.setAttribute('aria-label', `Mensagem para adotar ${a.nome}`);
      criar('button', 'Pedir adoção', card).onclick = tentar(async () => {
        await api('POST', '/api/pedidos', { animal_id: a.id, mensagem: campo.value });
        await carregar();
        avisar('Pedido enviado!');
      });
    }

    if (usuario?.papel === 'admin') {
      const acoes = criar('div', '', card, 'acoes');
      criar('button', 'Editar', acoes, 'secundario').onclick = () => {
        const f = $('#animal').elements;
        f.animalId.value = a.id;
        for (const c of ['nome', 'especie', 'idade', 'descricao']) f[c].value = a[c] ?? '';
        $('#admin').scrollIntoView({ behavior: 'smooth' });
        f.nome.focus();
      };
      criar('button', 'Excluir', acoes, 'perigo').onclick = tentar(async () => {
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
  if (pedidos.length === 0) criar('p', 'Nenhum pedido por enquanto.', $('#pedidos'));

  for (const p of pedidos) {
    const card = criar('article', '', $('#pedidos'));
    criar('h3', p.animal, card);
    criar('span', p.status, card, `selo ${p.status}`);
    criar('p', `${p.solicitante}: ${p.mensagem}`, card);
    if (usuario.papel === 'admin' && p.status === 'pendente') {
      const acoes = criar('div', '', card, 'acoes');
      for (const [rotulo, status] of [['Aprovar', 'aprovado'], ['Recusar', 'recusado']]) {
        criar('button', rotulo, acoes, status === 'recusado' ? 'perigo' : '').onclick = tentar(async () => {
          await api('PATCH', `/api/pedidos/${p.id}`, { status });
          await carregar();
        });
      }
    }
  }
}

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
  const { animalId, nome, especie, idade, descricao } = campos(form);
  const dados = {
    nome,
    especie,
    idade: idade === '' ? null : Number(idade),
    descricao,
  };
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