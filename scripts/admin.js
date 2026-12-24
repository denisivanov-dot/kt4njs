const { prisma } = require('../src/config');

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Укажите email: npm run admin -- user@example.com');
  const user = await prisma.user.update({
    where: { email },
    data: { role: 'ADMIN' }
  });
  console.log('Администратор:', user.email);
}

main().catch(error => {
  console.error(error.code === 'P2025' ? 'Пользователь не найден' : error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
