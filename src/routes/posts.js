const router = require('express').Router();
const { prisma } = require('../config');
const validate = require('../middleware/validate');

const include = { author: true, tags: true };

function postData({ authorId, tags, ...data }, update = false) {
  if (authorId !== undefined) {
    data.author = { connect: { id: authorId } };
  }
  if (tags !== undefined) {
    data.tags = update ? { set: [] } : {};
    data.tags.connectOrCreate = tags.map(name => ({
      where: { name },
      create: { name }
    }));
  }
  return data;
}

async function canEdit(req, res, next) {
  if (req.user.role === 'USER') {
    const post = await prisma.post.findUniqueOrThrow({
      where: req.validated,
      select: { authorId: true }
    });
    if (post.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Доступ только для автора' });
    }
  }
  next();
}

router.get('/', validate.posts, async (req, res) => {
  const { page, limit, search, published, authorId } = req.validated;
  const where = { published, authorId };

  if (search) {
    // Для поиска без учёта регистра кириллицы сравниваем заголовки в JS.
    const titles = await prisma.post.findMany({
      where,
      select: { id: true, title: true }
    });
    const text = search.toLowerCase();
    const ids = titles.filter(post => post.title.toLowerCase().includes(text))
      .map(post => post.id);
    where.id = { in: ids };
  }

  const total = await prisma.post.count({ where });
  const data = await prisma.post.findMany({
    where,
    include,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit
  });
  res.json({ data, meta: { total, page, limit, pages: Math.ceil(total / limit) } });
});

router.get('/:id', validate.id, async (req, res) => {
  const post = await prisma.post.findUniqueOrThrow({ where: req.validated, include });
  res.json(post);
});

router.post('/', validate.createPost, async (req, res) => {
  if (req.validated.authorId && req.validated.authorId !== req.user.id) {
    return res.status(403).json({ error: 'Нельзя создать пост от чужого имени' });
  }
  req.validated.authorId = req.user.id;
  const post = await prisma.post.create({ data: postData(req.validated), include });
  res.status(201).json(post);
});

router.patch('/:id', validate.id, canEdit, validate.updatePost, async (req, res) => {
  const post = await prisma.post.update({
    where: { id: Number(req.params.id) },
    data: postData(req.validated, true),
    include
  });
  res.json(post);
});

router.delete('/:id', validate.id, canEdit, async (req, res) => {
  await prisma.post.delete({ where: req.validated });
  res.sendStatus(204);
});

module.exports = router;
