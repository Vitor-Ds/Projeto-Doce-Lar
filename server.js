const fs = require('fs');
const path = require('path');
const https = require('https');
const express = require('express');
const session = require('express-session');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: 'strict', maxAge: 60 * 60 * 1000 },
}));
//-------------------------------------------------------------------------------
app.use('/api', require('./routes/auth'));
app.use('/api/animais', require('./routes/animais'));
app.use('/api/pedidos', require('./routes/pedidos'));

//-------------------------------------------------------------------------------
app.use('/api', (req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido' });
  }
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});

const opcoes = {
  key: fs.readFileSync(path.join(__dirname, 'certs', 'key.pem')),
  cert: fs.readFileSync(path.join(__dirname, 'certs', 'cert.pem')),
};

https.createServer(opcoes, app).listen(3000, () => {
  console.log('Servidor em https://localhost:3000');
  console.log('Pasta pública:', path.join(__dirname, 'public'));
  console.log('index.html existe?', fs.existsSync(path.join(__dirname, 'public', 'index.html')));
});