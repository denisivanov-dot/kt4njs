const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { secret } = require('../config');

function signToken(session, type) {
  return jwt.sign({ sid: session.id, type }, secret, {
    algorithm: 'HS256',
    jwtid: randomUUID(),
    expiresIn: type === 'access' ? '15m' : '7d'
  });
}

function verifyToken(token, type) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (payload.type === type && typeof payload.sid === 'string') return payload.sid;
  } catch {
    // Просроченный или неверно подписанный токен не даёт доступа.
  }
  return null;
}

module.exports = { signToken, verifyToken };
