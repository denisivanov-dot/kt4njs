const router = require('express').Router();
const bcrypt = require('bcrypt');
const { rateLimit } = require('express-rate-limit');
const { prisma } = require('../config');
const validate = require('../middleware/validate');
const { access, refresh } = require('../middleware/auth');
const { signToken, verifyToken } = require('../utils/jwt');

const week = 7 * 24 * 60 * 60 * 1000;
const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/auth'
};

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: 'Слишком много попыток входа' }
});

async function register(req, res) {
  const { email, name, password } = req.validated;
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, name, passwordHash } });
  res.status(201).json(user);
}

router.post('/register', validate.register, register);

router.post('/login', loginLimit, validate.login, async (req, res) => {
  const { email, password } = req.validated;
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true }
  });

  if (!user?.passwordHash || !await bcrypt.compare(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Неверный email или пароль' });
  }

  const session = await prisma.session.create({
    data: { userId: user.id, expiresAt: new Date(Date.now() + week) }
  });
  res.cookie('refreshToken', signToken(session, 'refresh'), { ...cookie, maxAge: week });
  res.json({ accessToken: signToken(session, 'access') });
});

router.post('/refresh', refresh, (req, res) => {
  res.json({ accessToken: signToken(req.session, 'access') });
});

router.post('/logout', async (req, res) => {
  const id = verifyToken(req.cookies.refreshToken, 'refresh');
  if (id) await prisma.session.deleteMany({ where: { id } });
  res.clearCookie('refreshToken', cookie);
  res.sendStatus(204);
});

router.get('/me', access, (req, res) => res.json(req.user));

module.exports = { router, register };
