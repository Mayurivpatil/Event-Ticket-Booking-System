const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const validateEnv = () => {
  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('PORT environment variable must be a valid TCP port number.');
  }

  const nodeEnv = process.env.NODE_ENV || 'development';
  const requiredVars = ['DATABASE_URL', 'JWT_SECRET'];

  for (const key of requiredVars) {
    if (!process.env[key] || String(process.env[key]).trim() === '') {
      throw new Error(`Missing required environment variable: ${key}`);
    }
  }

  if (String(process.env.JWT_SECRET).length < 16) {
    throw new Error('JWT_SECRET must be at least 16 characters long.');
  }

  return {
    port,
    nodeEnv,
    databaseUrlConfigured: Boolean(process.env.DATABASE_URL),
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  };
};

module.exports = validateEnv();
