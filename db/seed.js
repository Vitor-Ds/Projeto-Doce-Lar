const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

const db = new Database(path.join(__dirname, 'banco.db'));
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

// Admin de exemplo: a senha é gravada como hash
const hash = bcrypt.hashSync('admin123', 10);
db.prepare(`INSERT OR IGNORE INTO usuarios (nome, email, senha_hash, papel)
            VALUES (?, ?, ?, 'admin')`).run('Admin', 'admin@larfeliz.com', hash);

// Animais de exemplo: só insere se a tabela estiver vazia
const { total } = db.prepare('SELECT COUNT(*) AS total FROM animais').get();
if (total === 0) {
  const inserir = db.prepare(
    'INSERT INTO animais (nome, especie, idade, descricao) VALUES (?, ?, ?, ?)'
  );
  inserir.run('Thor', 'Cachorro', 3, 'Brincalhão e dócil');
  inserir.run('Mia', 'Gato', 1, 'Calma e carinhosa');
}

console.log('Banco criado!'); 