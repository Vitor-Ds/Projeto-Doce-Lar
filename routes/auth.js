const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db/conexao');
const { exigeLogin } = require('../middlewares/auth');

const router = express.Router();

// Cadastro
router.post('/usuarios', async (req, res) => {
  const { nome, email, senha } = req.body || {};

  if (typeof nome !== 'string' || !nome.trim()) {
    return res.status(400).json({ erro: 'Informe o nome' });
  }
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ erro: 'Informe um email válido' });
  }
  if (typeof senha !== 'string' || senha.length < 8 || Buffer.byteLength(senha) > 72) {
    return res.status(400).json({ erro: 'A senha deve ter de 8 a 72 caracteres (acentos contam em dobro no limite)' });
  }

  const hash = await bcrypt.hash(senha, 10);
  try {
    const r = db.prepare('INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)')
      .run(nome.trim(), email.toLowerCase(), hash);
    res.status(201).json({ id: r.lastInsertRowid, nome: nome.trim() });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ erro: 'Email já cadastrado' });
    }
    throw err; // vai para o tratador de erros (500)
  }
});

// Login
router.post('/sessoes', async (req, res, next) => {
  const { email, senha } = req.body || {};
  if (typeof email !== 'string' || typeof senha !== 'string' || !email || !senha) {
    return res.status(400).json({ erro: 'Informe email e senha' });
  }

  const usuario = db.prepare('SELECT * FROM usuarios WHERE email = ?').get(email.toLowerCase());
  if (!usuario || !(await bcrypt.compare(senha, usuario.senha_hash))) {
    return res.status(401).json({ erro: 'Email ou senha incorretos' });
  }

  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.usuario = { id: usuario.id, nome: usuario.nome, papel: usuario.papel };
    res.json(req.session.usuario);
  });
});

// Quem está logado
router.get('/sessoes', exigeLogin, (req, res) => {
  res.json(req.session.usuario);
});

// Logout
router.delete('/sessoes', exigeLogin, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.status(204).end();
  });
});

module.exports = router;