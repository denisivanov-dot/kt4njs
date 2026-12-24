const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const request = require('supertest');
const bcrypt = require('bcrypt');

// Для каждого запуска создаём отдельную SQLite-базу.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kt04-'));
const db = path.join(dir, 'test.db');
fs.writeFileSync(db, '');
process.env.DATABASE_URL = 'file:' + db;
process.env.JWT_SECRET = randomBytes(32).toString('hex');

const app = require('../src/app');
const { prisma } = require('../src/config');
const { signToken, verifyToken } = require('../src/utils/jwt');
const api = request(app);
const password = 'TestPass123';
const account = { name: 'Иван', email: 'ivan@example.com', password };

async function createUser(name, role) {
  const email = name + '@example.com';
  const user = await prisma.user.create({
    data: { name, email, role, passwordHash: await bcrypt.hash(password, 4) }
  });
  const result = await api.post('/auth/login').send({ email, password }).expect(200);
  return { id: user.id, auth: 'Bearer ' + result.body.accessToken };
}

let owner, other, moderator, admin;
beforeAll(async () => {
  execFileSync(process.execPath, [path.resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], {
    env: { ...process.env }
  });
  owner = await createUser('owner', 'USER');
  other = await createUser('other', 'USER');
  moderator = await createUser('moderator', 'MODERATOR');
  admin = await createUser('admin', 'ADMIN');
}, 30000);

afterAll(async () => {
  await prisma.$disconnect();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('JWT: access и refresh нельзя подменять друг другом', () => {
  const token = signToken({ id: 'abc' }, 'access');
  expect(verifyToken(token, 'access')).toBe('abc');
  expect(verifyToken(token, 'refresh')).toBeNull();
  expect(verifyToken('invalid', 'access')).toBeNull();
});

test('Регистрация создаёт USER и сохраняет хеш bcrypt', async () => {
  const { body } = await api.post('/auth/register').send(account).expect(201);
  expect(body.role).toBe('USER');
  expect(body).not.toHaveProperty('passwordHash');
  const user = await prisma.user.findUnique({
    where: { id: body.id }, select: { passwordHash: true }
  });
  expect(await bcrypt.compare(password, user.passwordHash)).toBe(true);
});

test('Повторная регистрация с занятым email — 409', async () => {
  await api.post('/auth/register').send({ ...account, email: 'owner@example.com' }).expect(409);
});

test('Нельзя назначить себе роль при регистрации', async () => {
  await api.post('/auth/register').send({ ...account, role: 'ADMIN' }).expect(400);
});

test('Вход выдаёт access token и refresh в HttpOnly cookie', async () => {
  const res = await api.post('/auth/login').send({ email: 'owner@example.com', password }).expect(200);
  expect(res.body.accessToken).toBeTruthy();
  expect(res.body.refreshToken).toBeUndefined();
  expect(res.headers['set-cookie'][0]).toMatch(/refreshToken=.*HttpOnly/);
});

test('Неверный пароль — 401', async () => {
  await api.post('/auth/login').send({ email: 'owner@example.com', password: 'bad' }).expect(401);
});

test('Без токена профиль недоступен', async () => {
  await api.get('/auth/me').expect(401);
});

test('С токеном доступен свой профиль', async () => {
  const { body } = await api.get('/auth/me').set('Authorization', owner.auth).expect(200);
  expect(body.id).toBe(owner.id);
  expect(body).not.toHaveProperty('passwordHash');
});

test('Обновление токена и отзыв сессии после выхода', async () => {
  const agent = request.agent(app);
  const login = await agent.post('/auth/login').send({ email: 'owner@example.com', password }).expect(200);
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  const { body } = await agent.post('/auth/refresh').expect(200);
  expect(body.accessToken).not.toBe(login.body.accessToken);
  const auth = 'Bearer ' + body.accessToken;
  await api.get('/auth/me').set('Authorization', auth).expect(200);
  const logout = await agent.post('/auth/logout').expect(204);
  expect(logout.headers['set-cookie'][0]).toMatch(/^refreshToken=;/);
  await api.post('/auth/refresh').set('Cookie', cookie).expect(401);
  await api.get('/auth/me').set('Authorization', auth).expect(401);
});

async function createPost() {
  const { body } = await api.post('/api/posts').set('Authorization', owner.auth)
    .send({ title: 'Пост', tags: ['JS'] }).expect(201);
  expect(body.author.id).toBe(owner.id);
  expect(body.author).not.toHaveProperty('passwordHash');
  return '/api/posts/' + body.id;
}

test('Владелец изменяет и удаляет свой пост', async () => {
  const url = await createPost();
  await api.patch(url).set('Authorization', owner.auth).send({ title: 'Новый' }).expect(200);
  await api.delete(url).set('Authorization', owner.auth).expect(204);
});

test('Другой USER не может удалить пост — 403', async () => {
  const url = await createPost();
  await api.delete(url).set('Authorization', other.auth).expect(403);
  await api.get(url).set('Authorization', owner.auth).expect(200);
});

test('Другой USER не может изменить пост или подменить автора', async () => {
  const url = await createPost();
  await api.patch(url).set('Authorization', other.auth).send({ title: 'Текст' }).expect(403);
  await api.post('/api/posts').set('Authorization', other.auth)
    .send({ title: 'Текст', authorId: owner.id }).expect(403);
});

test.each(['MODERATOR', 'ADMIN'])('%s управляет чужими постами и видит пользователей', async role => {
  const { auth } = role === 'ADMIN' ? admin : moderator;
  const url = await createPost();
  await api.patch(url).set('Authorization', auth).send({ published: true }).expect(200);
  await api.delete(url).set('Authorization', auth).expect(204);
  const { body } = await api.get('/api/users').set('Authorization', auth).expect(200);
  expect(JSON.stringify(body)).not.toContain('passwordHash');
});

test('Список постов доступен USER, список пользователей закрыт', async () => {
  await api.get('/api/posts').set('Authorization', owner.auth).expect(200);
  await api.get('/api/users').set('Authorization', owner.auth).expect(403);
  await api.get('/api/posts').expect(401);
});

test('Только ADMIN меняет роль, изменение действует сразу', async () => {
  const url = '/admin/users/' + other.id + '/role';
  const data = { role: 'MODERATOR' };
  await api.patch(url).set('Authorization', other.auth).send(data).expect(403);
  await api.patch(url).set('Authorization', moderator.auth).send(data).expect(403);
  await api.patch(url).set('Authorization', admin.auth).send(data).expect(200);
  await api.get('/api/users').set('Authorization', other.auth).expect(200);
  await api.patch(url).set('Authorization', admin.auth).send({ role: 'USER' }).expect(200);
});

test('Helmet добавляет оба заголовка', async () => {
  await api.get('/auth/me').expect('X-Frame-Options', 'SAMEORIGIN')
    .expect('X-Content-Type-Options', 'nosniff').expect(401);
});

test('Тело больше 10 КБ отклоняется', async () => {
  await api.post('/auth/register').send({ name: 'a'.repeat(10241) }).expect(413);
});
