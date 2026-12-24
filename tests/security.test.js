const request = require('supertest');
const app = require('../src/app');
const errorHandler = require('../src/middleware/errorHandler');

test('После 10 запросов вход ограничен на 15 минут', async () => {
  for (let i = 0; i < 10; i++) {
    await request(app).post('/auth/login').send({}).expect(400);
  }
  const res = await request(app).post('/auth/login').send({}).expect(429);
  expect(Number(res.headers['retry-after'])).toBeGreaterThan(890);
});

test('В production клиент не видит стек и внутреннее сообщение', () => {
  const env = process.env.NODE_ENV;
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    process.env.NODE_ENV = 'production';
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    errorHandler(new Error('private'), {}, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Внутренняя ошибка сервера' });
  } finally {
    process.env.NODE_ENV = env;
    log.mockRestore();
  }
});
