const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');

if (!fs.existsSync('.env')) {
  fs.copyFileSync('.env.example', '.env');
}
require('dotenv').config();

if (!process.env.JWT_SECRET) {
  const secret = randomBytes(32).toString('hex');
  const config = fs.readFileSync('.env', 'utf8').replace(/^JWT_SECRET=.*$/m, '');
  fs.writeFileSync('.env', config.trim() + '\nJWT_SECRET=' + secret + '\n');
}

const file = process.env.DATABASE_URL.replace(/^file:/, '');
fs.closeSync(fs.openSync(path.resolve('prisma', file), 'a'));
