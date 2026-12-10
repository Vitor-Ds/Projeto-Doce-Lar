function mostrar(qual) {
  $('#login').hidden = qual !== 'login';
  $('#cadastro').hidden = qual !== 'cadastro';
  document.querySelectorAll('[data-aba]').forEach((b) => {
    b.classList.toggle('ativa', b.dataset.aba === qual);
  });
  avisar('');
}

document.querySelectorAll('[data-aba]').forEach((b) => {
  b.onclick = () => mostrar(b.dataset.aba);
});

$('#login').onsubmit = tentar(async (e) => {
  await api('POST', '/api/sessoes', campos(e.target));
  location.href = '/'; // login feito: volta para a página principal
});

$('#cadastro').onsubmit = tentar(async (e) => {
  const form = e.target;
  await api('POST', '/api/usuarios', campos(form));
  form.reset();
  mostrar('login');
  avisar('Conta criada! Agora faça login.');
});

// Quem já está logado não precisa ver esta página
fetch('/api/sessoes').then((r) => { if (r.ok) location.href = '/'; });