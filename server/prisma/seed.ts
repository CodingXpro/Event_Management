
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Create admin account
  const passwordHash = await bcrypt.hash('Admin@12345', 12);

  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      name: 'Portal Admin',
      passwordHash,
      role: Role.ADMIN,
    },
  });

  // Find or create top-level category
  // findFirst supports parentId: null correctly
  let parent = await prisma.category.findFirst({
    where: {
      name: 'Technology',
      parentId: null,
    },
  });

  if (!parent) {
    parent = await prisma.category.create({
      data: {
        name: 'Technology',
      },
    });
  }

  // Find or create nested category
  let child = await prisma.category.findFirst({
    where: {
      name: 'Conferences',
      parentId: parent.id,
    },
  });

  if (!child) {
    child = await prisma.category.create({
      data: {
        name: 'Conferences',
        parentId: parent.id,
      },
    });
  }

  console.log('Seed completed successfully!');
  console.log('Admin username: admin');
  console.log('Admin password: Admin@12345');
  console.log('Categories: Technology → Conferences');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
