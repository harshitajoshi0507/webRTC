import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = 'admin@example.com';
  const password = 'password123';
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, password }
  });
  console.log('Seeded admin user:', email);
}

main().finally(() => prisma.$disconnect());


