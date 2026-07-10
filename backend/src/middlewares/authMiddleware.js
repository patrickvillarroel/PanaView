const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { error } = require('../utils/responseHelper');
const { TokenRevocado } = require('../models');

// Middleware para verificar JWT
async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return error(res, 'Token no proporcionado', 401);
  }

  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : authHeader;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const revocado = await TokenRevocado.findByPk(tokenHash);
    if (revocado) {
      return error(res, 'Token inválido o expirado', 401);
    }

    req.user = decoded;
    req.token = token;
    next();
  } catch (err) {
    return error(res, 'Token inválido o expirado', 401);
  }
}

module.exports = authMiddleware;
