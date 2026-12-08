const express = require('express');
const db = require('../db/conexao');
const { exigeLogin, exigeAdmin } = require('../middlewares/auth');

const router = express.Router();
router.use(exigeLogin); // todas as rotas de pedidos exigem login

const buscar = (id) => db.prepare('SELECT * FROM pedidos WHERE id = ?').get(id);

router.post('/', (req, res) => {
  const { animal_id, mensagem } = req.body || {};
  if (!Number.isInteger(animal_id)) return res.status(400).json({ erro: 'Informe o animal' });
  if (typeof mensagem !== 'string' || !mensagem.trim()) {
    return res.status(400).json({ erro: 'Escreva uma mensagem' });
  }

  const animal = db.prepare('SELECT * FROM animais WHERE id = ?').get(animal_id);
  if (!animal) return res.status(404).json({ erro: 'Animal não encontrado' });
  if (!animal.disponivel) return res.status(409).json({ erro: 'Animal já adotado' });

  const usuarioId = req.session.usuario.id; // vem da sessão, não do cliente
  const repetido = db.prepare('SELECT id FROM pedidos WHERE usuario_id = ? AND animal_id = ?')
    .get(usuarioId, animal_id);
  if (repetido) return res.status(409).json({ erro: 'Você já pediu este animal' });

  const r = db.prepare('INSERT INTO pedidos (usuario_id, animal_id, mensagem) VALUES (?, ?, ?)')
    .run(usuarioId, animal_id, mensagem.trim());
  res.status(201).json(buscar(r.lastInsertRowid));
});

router.get('/', (req, res) => {
  const { id, papel } = req.session.usuario;
  const sql = `SELECT p.*, a.nome AS animal, u.nome AS solicitante
               FROM pedidos p
               JOIN animais a ON a.id = p.animal_id
               JOIN usuarios u ON u.id = p.usuario_id`;
  const pedidos = papel === 'admin'
    ? db.prepare(sql).all()
    : db.prepare(`${sql} WHERE p.usuario_id = ?`).all(id);
  res.json(pedidos);
});

router.patch('/:id', exigeAdmin, (req, res) => {
  const { status } = req.body || {};
  if (!['aprovado', 'recusado'].includes(status)) {
    return res.status(400).json({ erro: "O status deve ser 'aprovado' ou 'recusado'" });
  }

  const pedido = buscar(req.params.id);
  if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado' });
  if (pedido.status !== 'pendente') return res.status(409).json({ erro: 'Pedido já foi decidido' });

  // Transação: ou tudo é gravado, ou nada
  db.transaction(() => {
    db.prepare('UPDATE pedidos SET status = ? WHERE id = ?').run(status, pedido.id);
    if (status === 'aprovado') {
      db.prepare('UPDATE animais SET disponivel = 0 WHERE id = ?').run(pedido.animal_id);
      db.prepare("UPDATE pedidos SET status = 'recusado' WHERE animal_id = ? AND status = 'pendente'")
        .run(pedido.animal_id);
    }
  })();

  res.json(buscar(pedido.id));
});

module.exports = router;