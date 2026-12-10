const path = require('path');
const { execSync } = require('child_process');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

if (!process.env.TEST_DATABASE_URL) {
  console.error('TEST_DATABASE_URL is not set in backend/.env');
  process.exit(1);
}

execSync('npx prisma migrate deploy', {
  cwd: path.resolve(__dirname, '..'),
  env: {
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL,
  },
  stdio: 'inherit',
});
