import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Prisma CLI operations use the session/direct connection; the app uses DATABASE_URL.
    url: process.env.DIRECT_URL,
  },
});
