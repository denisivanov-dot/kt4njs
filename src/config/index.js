require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

if (!process.env.JWT_SECRET) throw new Error('Не задан JWT_SECRET');

module.exports = {
  port: Number(process.env.PORT || 3004),
  secret: process.env.JWT_SECRET,
  prisma: new PrismaClient({ omit: { user: { passwordHash: true } } })
};
