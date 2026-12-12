import 'dotenv/config';
import { hash } from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

async function createAdmin() {
  const connectionString = process.env.DATABASE_URL;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!connectionString || !email || !password) {
    throw new Error('DATABASE_URL, ADMIN_EMAIL, and ADMIN_PASSWORD are required.');
  }
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (Buffer.byteLength(password, 'utf8') < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Admin password must be 12 to 72 UTF-8 bytes.');
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const existing = await prisma.admin.findUnique({ where: { email } });
    if (existing) {
      throw new Error('An admin with that email already exists.');
    }

    await prisma.admin.create({
      data: {
        email,
        passwordHash: await hash(password, 12),
      },
    });
    console.log(`Admin account created for ${email}.`);
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error.';
  console.error(`Admin creation failed: ${message}`);
  process.exitCode = 1;
});
