const express = require('express');
const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../src/config/prisma');
const config = require('../src/config/env');
const { authenticate, authorizeRoles } = require('../src/middleware/authMiddleware');
const { errorMiddleware } = require('../src/middleware/errorMiddleware');

const createMiddlewareTestApp = () => {
  const testApp = express();
  testApp.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ success: true, user: req.user });
  });
  testApp.get('/admin-only', authenticate, authorizeRoles('ADMIN'), (req, res) => {
    res.status(200).json({ success: true, user: req.user });
  });
  testApp.use(errorMiddleware);
  return testApp;
};

describe('Authentication & Authorization Middleware', () => {
  let regularUser;
  let adminUser;
  let testApp;

  beforeAll(() => {
    testApp = createMiddlewareTestApp();
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const hash = await bcrypt.hash('Password123!', 10);
    regularUser = await prisma.user.create({
      data: { name: 'Regular User', email: 'user@test.com', password: hash, role: 'USER' },
    });
    adminUser = await prisma.user.create({
      data: { name: 'Admin User', email: 'admin@test.com', password: hash, role: 'ADMIN' },
    });
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('rejects requests without an Authorization header (401)', async () => {
    const res = await request(testApp).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects malformed Authorization headers (401)', async () => {
    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', 'Token abc123');
    expect(res.status).toBe(401);
  });

  it('rejects invalid JWT tokens (401)', async () => {
    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(res.status).toBe(401);
  });

  it('rejects expired JWT tokens (401)', async () => {
    const expiredToken = jwt.sign(
      { id: regularUser.id, email: regularUser.email, role: regularUser.role },
      config.jwtSecret,
      { expiresIn: '-10s' }
    );

    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
  });

  it('rejects valid JWT if user no longer exists in DB (401)', async () => {
    const token = jwt.sign(
      { id: 999999, email: 'ghost@test.com', role: 'USER' },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('attaches sanitized user to req.user for a valid token (200)', async () => {
    const token = jwt.sign(
      { id: regularUser.id, email: regularUser.email, role: regularUser.role },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      id: regularUser.id,
      name: 'Regular User',
      email: 'user@test.com',
      role: 'USER',
    });
    expect(res.body.user.password).toBeUndefined();
  });

  it('blocks non-ADMIN users from admin-only routes (403)', async () => {
    const userToken = jwt.sign(
      { id: regularUser.id, email: regularUser.email, role: regularUser.role },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    const res = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('allows ADMIN users on admin-only routes (200)', async () => {
    const adminToken = jwt.sign(
      { id: adminUser.id, email: adminUser.email, role: adminUser.role },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    const res = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('ADMIN');
  });
});
