const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const auth = require('./routes/auth');
const { access, allow } = require('./middleware/auth');
const validate = require('./middleware/validate');
const { prisma } = require('./config');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(helmet());
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.use('/auth', auth.router);
app.use('/api/posts', access, require('./routes/posts'));
app.use('/api/users', access, require('./routes/users'));

app.patch('/admin/users/:id/role', access, allow('ADMIN'), validate.id, validate.role, async (req, res) => {
  const user = await prisma.user.update({
    where: { id: Number(req.params.id) },
    data: req.validated
  });
  res.json(user);
});

app.use((req, res) => res.status(404).json({ error: 'Маршрут не найден' }));
app.use(errorHandler);

module.exports = app;
