const router = require('express').Router();
const { prisma } = require('../config');
const validate = require('../middleware/validate');

const { allow } = require('../middleware/auth');
const { register } = require('./auth');
const staff = allow('MODERATOR', 'ADMIN');
const admin = allow('ADMIN');

router.get('/', staff, validate.users, async (req, res) => {
  const { page, limit } = req.validated;
  const total = await prisma.user.count();
  const data = await prisma.user.findMany({
    orderBy: { id: 'asc' },
    skip: (page - 1) * limit,
    take: limit
  });
  res.json({ data, meta: { total, page, limit, pages: Math.ceil(total / limit) } });
});

router.post('/', admin, validate.register, register);

router.get('/:id', staff, validate.id, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: req.validated,
    include: { posts: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] } }
  });
  res.json(user);
});

router.patch('/:id', admin, validate.id, validate.updateUser, async (req, res) => {
  const user = await prisma.user.update({
    where: { id: Number(req.params.id) },
    data: req.validated
  });
  res.json(user);
});

router.delete('/:id', admin, validate.id, async (req, res) => {
  await prisma.user.delete({ where: req.validated });
  res.sendStatus(204);
});

module.exports = router;
