function exigeLogin(req, res, next) {
  if (!req.session.usuario) {
    return res.status(401).json({ erro: 'Faça login para continuar' });
  }
  next();
}

function exigeAdmin(req, res, next) {
  if (req.session.usuario?.papel !== 'admin') {
    return res.status(403).json({ erro: 'Acesso restrito ao administrador' });
  }
  next();
}

module.exports = { exigeLogin, exigeAdmin };