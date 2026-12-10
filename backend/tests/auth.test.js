const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const config = require('../src/config/env');

describe('Authentication API (/api/auth)', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes password with bcrypt, and returns sanitized user + JWT', async () => {
      const payload = {
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'Password123!',
      };

      const res = await request(app).post('/api/auth/register').send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.data.user.password).toBeUndefined();
      expect(typeof res.body.data.token).toBe('string');

      const decoded = jwt.verify(res.body.data.token, config.jwtSecret);
      expect(decoded.id).toBe(res.body.data.user.id);
      expect(decoded.role).toBe('USER');

      const dbUser = await prisma.user.findUnique({ where: { email: 'alice@example.com' } });
      expect(dbUser).not.toBeNull();
      expect(dbUser.password).not.toBe(payload.password);
      expect(dbUser.password.startsWith('$2')).toBe(true);
      const isHashedMatch = await bcrypt.compare(payload.password, dbUser.password);
      expect(isHashedMatch).toBe(true);
    });

    it('always assigns USER role and prevents role escalation even if role=ADMIN is supplied', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('USER');

      const dbUser = await prisma.user.findUnique({ where: { email: 'sneaky@example.com' } });
      expect(dbUser.role).toBe('USER');
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'Password456!',
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('rejects missing required fields with 400 Bad Request', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'missing@example.com',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.length).toBeGreaterThan(0);
    });

    it('rejects invalid email format and short password with 400 Bad Request', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Bad Input',
        email: 'not-a-valid-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('rejects whitespace-only name and password with 400 Bad Request', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '   ',
        email: 'space@example.com',
        password: '      ',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const hashedPassword = await bcrypt.hash('ValidPass123!', 10);
      await prisma.user.create({
        data: {
          name: 'Bob Builder',
          email: 'bob@example.com',
          password: hashedPassword,
          role: 'USER',
        },
      });
    });

    it('logs in valid user and returns a signed JWT token without password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'ValidPass123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        name: 'Bob Builder',
        email: 'bob@example.com',
        role: 'USER',
      });
      expect(res.body.data.user.password).toBeUndefined();
      expect(typeof res.body.data.token).toBe('string');

      const decoded = jwt.verify(res.body.data.token, config.jwtSecret);
      expect(decoded.email).toBe('bob@example.com');
      expect(decoded.role).toBe('USER');
    });

    it('rejects incorrect password with 401 Unauthorized', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects non-existent email with 401 Unauthorized', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'ValidPass123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects missing or malformed login fields with 400 Bad Request', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the authenticated user profile when given a valid JWT', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Profile User',
        email: 'profile@example.com',
        password: 'Password123!',
      });

      const token = registerRes.body.data.token;

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.success).toBe(true);
      expect(meRes.body.data.user).toMatchObject({
        name: 'Profile User',
        email: 'profile@example.com',
        role: 'USER',
      });
      expect(meRes.body.data.user.password).toBeUndefined();
    });

    it('rejects unauthenticated requests to /api/auth/me with 401', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });
});
