const express = require('express');
const db = require('../db/conexao');
const { exigeLogin, exigeAdmin } = require('../middlewares/auth');

const router = express.Router();
const admin = [exigeLogin, exigeAdmin];

const buscar = (id) => db.prepare('SELECT * FROM animais WHERE id = ?').get(id);

// Retorna a mensagem de erro, ou null se os dados forem válidos
function validar({ nome, especie, idade, descricao }) {
  if (typeof nome !== 'string' || !nome.trim()) return 'Informe o nome';
  if (typeof especie !== 'string' || !especie.trim()) return 'Informe a espécie';
  if (!Number.isInteger(idade) || idade < 0 || idade > 40) return 'A idade deve ser um número inteiro de 0 a 40';
  if (descricao !== undefined && descricao !== null && typeof descricao !== 'string') return 'Descrição inválida';
  return null;
}

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM animais ORDER BY id').all());
});

router.get('/:id', (req, res) => {
  const animal = buscar(req.params.id);
  if (!animal) return res.status(404).json({ erro: 'Animal não encontrado' });
  res.json(animal);
});

router.post('/', admin, (req, res) => {
  const dados = req.body || {};
  const erro = validar(dados);
  if (erro) return res.status(400).json({ erro });

  const r = db.prepare('INSERT INTO animais (nome, especie, idade, descricao) VALUES (?, ?, ?, ?)')
    .run(dados.nome.trim(), dados.especie.trim(), dados.idade, dados.descricao || '');
  res.status(201).json(buscar(r.lastInsertRowid));
});

router.put('/:id', admin, (req, res) => {
  if (!buscar(req.params.id)) return res.status(404).json({ erro: 'Animal não encontrado' });

  const dados = req.body || {};
  const erro = validar(dados);
  if (erro) return res.status(400).json({ erro });

  db.prepare('UPDATE animais SET nome = ?, especie = ?, idade = ?, descricao = ? WHERE id = ?')
    .run(dados.nome.trim(), dados.especie.trim(), dados.idade, dados.descricao || '', req.params.id);
  res.json(buscar(req.params.id));
});

router.delete('/:id', admin, (req, res) => {
  if (!buscar(req.params.id)) return res.status(404).json({ erro: 'Animal não encontrado' });

  const pedido = db.prepare('SELECT id FROM pedidos WHERE animal_id = ?').get(req.params.id);
  if (pedido) return res.status(409).json({ erro: 'Animal possui pedidos e não pode ser excluído' });

  db.prepare('DELETE FROM animais WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

module.exports = router;