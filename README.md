# КТ 4. API блога

В корне проекта выполните команды по очереди (проверено на Node.js 26).

```sh
npm install
npm test
npm start
```

Сервер доступен по адресу http://localhost:3004. При установке создаётся .env со случайным секретом JWT. При запуске Prisma применяет миграции SQLite. Для тестов используется отдельная временная база.

## Проверка входа

В другом терминале зарегистрируйте пользователя и войдите в систему.

```sh
curl -X POST http://localhost:3004/auth/register -H 'Content-Type: application/json' -d '{"name":"Иван","email":"ivan@example.com","password":"Example1234"}'
curl -i -X POST http://localhost:3004/auth/login -H 'Content-Type: application/json' -d '{"email":"ivan@example.com","password":"Example1234"}'
```

Скопируйте значение accessToken из ответа и подставьте его вместо TOKEN.

```sh
curl http://localhost:3004/auth/me -H 'Authorization: Bearer TOKEN'
curl http://localhost:3004/api/posts -H 'Authorization: Bearer TOKEN' -H 'Content-Type: application/json' -d '{"title":"Мой пост","tags":["node"]}'
```

Access-токен действует 15 минут. Refresh-токен передаётся в HttpOnly cookie на 7 дней. В клиенте с поддержкой cookie используйте POST /auth/refresh для получения нового access-токена и POST /auth/logout для завершения сессии. В production для cookie требуется HTTPS.

## Роли

Новый пользователь получает роль USER. Чтобы назначить первого администратора, выполните в папке проекта после регистрации:

```sh
npm run admin -- ivan@example.com
```

Администратор может назначить роль через PATCH /admin/users/:id/role с JSON-телом `{"role":"MODERATOR"}`. Доступные роли — USER, MODERATOR и ADMIN. Изменения действуют сразу.

Автор определяется по текущей сессии. USER редактирует и удаляет только свои посты. MODERATOR и ADMIN могут менять любые посты и просматривать пользователей. Создание, изменение и удаление пользователей через /api/users доступны только ADMIN.
