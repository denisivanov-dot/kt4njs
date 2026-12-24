const { prisma } = require('../config');
const { verifyToken } = require('../utils/jwt');

function authenticate(type) {
  return async (req, res, next) => {
    const token = type === 'access'
      ? req.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
      : req.cookies.refreshToken;

    const id = verifyToken(token, type);
    const session = id && await prisma.session.findUnique({
      where: { id },
      include: { user: true }
    });

    if (!session || session.expiresAt <= new Date()) {
      return res.status(401).json({ error: 'Требуется авторизация' });
    }
    req.session = session;
    req.user = session.user;
    next();
  };
}

function allow(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Недостаточно прав' });
    }
    next();
  };
}

module.exports = { access: authenticate('access'), refresh: authenticate('refresh'), allow };
