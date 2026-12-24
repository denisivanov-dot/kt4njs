module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ details: ['Некорректный JSON'] });
  }
  if (err.code === 'P2002') {
    return res.status(409).json({ error: 'Такая запись уже существует' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Запись не найдена' });
  }
  if (err.code === 'P2003') {
    return res.status(409).json({ error: 'Сначала удалите посты пользователя' });
  }
  if (err.status === 413) {
    return res.status(413).json({ error: 'Слишком большой запрос' });
  }

  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
};
