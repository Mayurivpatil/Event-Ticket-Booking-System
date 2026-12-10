const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { signToken } = require('../src/utils/jwt');
const { bookEventTickets } = require('../src/services/bookingService');

describe('Ticket Booking, Seat Management & Cancellation APIs', () => {
  let adminUser;
  let userOne;
  let userTwo;
  let adminToken;
  let userOneToken;
  let userTwoToken;

  const futureDate = (daysFromNow) => {
    const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
    d.setUTCHours(19, 0, 0, 0);
    return d.toISOString();
  };

  const pastDate = (daysAgo = 2) => {
    const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    return d.toISOString();
  };

  const createSampleEvent = async (overrides = {}) =>
    prisma.event.create({
      data: {
        eventCode: overrides.eventCode || `EVT-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        name: overrides.name || 'Live Tech Conference',
        venue: overrides.venue || 'Grand Hall',
        category: overrides.category || 'Conference',
        dateTime: new Date(overrides.dateTime || futureDate(10)),
        ticketPrice: overrides.ticketPrice !== undefined ? overrides.ticketPrice : 50.0,
        availableSeats: overrides.availableSeats !== undefined ? overrides.availableSeats : 20,
      },
    });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const hash = await bcrypt.hash('Password123!', 10);
    adminUser = await prisma.user.create({
      data: { name: 'Admin User', email: 'admin@booking.test', password: hash, role: 'ADMIN' },
    });
    userOne = await prisma.user.create({
      data: { name: 'User One', email: 'user1@booking.test', password: hash, role: 'USER' },
    });
    userTwo = await prisma.user.create({
      data: { name: 'User Two', email: 'user2@booking.test', password: hash, role: 'USER' },
    });

    adminToken = signToken(adminUser);
    userOneToken = signToken(userOne);
    userTwoToken = signToken(userTwo);
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add positive whole-number seats to an existing event', async () => {
      const event = await createSampleEvent({ availableSeats: 15 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 35 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event.availableSeats).toBe(50);

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(50);
    });

    it('rejects non-ADMIN users (403) and unauthenticated callers (401)', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });

      const userRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ seats: 10 });
      expect(userRes.status).toBe(403);

      const unauthRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .send({ seats: 10 });
      expect(unauthRes.status).toBe(401);
    });

    it('rejects invalid seat quantities (0, negative, decimal, missing) with 400', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });

      for (const payload of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: 'abc' }, {}]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(10);
    });

    it('returns 404 when adding seats to a non-existent event', async () => {
      const res = await request(app)
        .post('/api/events/999999/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 20 });

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets successfully, calculates totalPrice, stores CONFIRMED booking, and reduces seats', async () => {
      const event = await createSampleEvent({ ticketPrice: 49.99, availableSeats: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.booking).toMatchObject({
        userId: userOne.id,
        eventId: event.id,
        tickets: 3,
        totalPrice: 149.97,
        status: 'CONFIRMED',
      });
      expect(res.body.data.booking.bookedAt).toBeDefined();

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent.availableSeats).toBe(7);
    });

    it('preserves historical booking totalPrice even after event ticketPrice changes', async () => {
      const event = await createSampleEvent({ ticketPrice: 40.0, availableSeats: 20 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.data.booking.totalPrice).toBe(80);

      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 95.0 });

      const historyRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.bookings[0].totalPrice).toBe(80);
    });

    it('rejects unauthenticated booking attempts with 401', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .send({ tickets: 2 });

      expect(res.status).toBe(401);
    });

    it('rejects invalid ticket quantities (0, negative, decimal, boolean, missing) without modifying seats', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });

      for (const payload of [
        { tickets: 0 },
        { tickets: -3 },
        { tickets: 1.5 },
        { tickets: true },
        { tickets: 'two' },
        {},
      ]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(10);
      expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
    });

    it('returns 404 for non-existent events', async () => {
      const res = await request(app)
        .post('/api/events/999999/book')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });

    it('rejects booking for past or already-started events without modifying seats', async () => {
      const pastEvent = await createSampleEvent({ dateTime: pastDate(1), availableSeats: 15 });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      const dbEvent = await prisma.event.findUnique({ where: { id: pastEvent.id } });
      expect(dbEvent.availableSeats).toBe(15);
      expect(await prisma.booking.count({ where: { eventId: pastEvent.id } })).toBe(0);
    });

    it('rejects booking for sold-out events or when requested tickets exceed available seats', async () => {
      const soldOutEvent = await createSampleEvent({ availableSeats: 0 });
      const soldOutRes = await request(app)
        .post(`/api/events/${soldOutEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });
      expect(soldOutRes.status).toBe(409);

      const limitedEvent = await createSampleEvent({ availableSeats: 4 });
      const exceedRes = await request(app)
        .post(`/api/events/${limitedEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 5 });
      expect(exceedRes.status).toBe(409);

      const dbLimited = await prisma.event.findUnique({ where: { id: limitedEvent.id } });
      expect(dbLimited.availableSeats).toBe(4);
      expect(await prisma.booking.count({ where: { eventId: limitedEvent.id } })).toBe(0);
    });

    it('prevents overselling under simultaneous concurrent booking requests', async () => {
      const event = await createSampleEvent({ ticketPrice: 30, availableSeats: 5 });

      const requests = Array.from({ length: 5 }, (_, idx) => {
        const token = idx % 2 === 0 ? userOneToken : userTwoToken;
        return request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 });
      });

      const responses = await Promise.all(requests);
      const succeeded = responses.filter((r) => r.status === 201);
      const conflicted = responses.filter((r) => r.status === 409);

      // With 5 seats and 2 tickets per request, at most 2 requests (4 seats) can succeed
      expect(succeeded).toHaveLength(2);
      expect(conflicted).toHaveLength(3);

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(1);

      const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
      expect(bookings).toHaveLength(2);
    });

    it('rolls back seat decrement if booking creation fails inside the transaction', async () => {
      const event = await createSampleEvent({ availableSeats: 10, ticketPrice: 50 });

      await expect(
        bookEventTickets({ userId: 999999, eventId: event.id, tickets: 3 })
      ).rejects.toThrow();

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(10);
      expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings with event details and pagination', async () => {
      const event1 = await createSampleEvent({ eventCode: 'EVT-ME-1', name: 'Jazz Night', ticketPrice: 25 });
      const event2 = await createSampleEvent({ eventCode: 'EVT-ME-2', name: 'Rock Show', ticketPrice: 60 });

      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });

      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 3 });

      const userOneRes = await request(app)
        .get('/api/bookings/me?page=1&limit=1')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(userOneRes.status).toBe(200);
      expect(userOneRes.body.success).toBe(true);
      expect(userOneRes.body.data.bookings).toHaveLength(1);
      expect(userOneRes.body.data.pagination).toMatchObject({
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
      });

      const allUserOneRes = await request(app)
        .get('/api/bookings/me?page=1&limit=10')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(allUserOneRes.body.data.bookings).toHaveLength(2);
      allUserOneRes.body.data.bookings.forEach((booking) => {
        expect(booking.userId).toBe(userOne.id);
        expect(booking.event).toBeDefined();
        expect(booking.event.name).toBeDefined();
      });
    });

    it('rejects unauthenticated requests to /api/bookings/me with 401', async () => {
      const res = await request(app).get('/api/bookings/me');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows the booking owner to cancel before event starts and restores seats', async () => {
      const event = await createSampleEvent({ availableSeats: 10, ticketPrice: 45 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.data.booking.id;
      expect((await prisma.event.findUnique({ where: { id: event.id } })).availableSeats).toBe(6);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.success).toBe(true);
      expect(cancelRes.body.data.booking.status).toBe('CANCELLED');
      expect(cancelRes.body.data.booking.event.availableSeats).toBe(10);

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(10);
    });

    it('rejects cancellation by another user (403) and unauthenticated user (401)', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking.id;

      const otherUserRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);
      expect(otherUserRes.status).toBe(403);

      const adminOtherRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminOtherRes.status).toBe(403);

      const unauthRes = await request(app).post(`/api/bookings/${bookingId}/cancel`);
      expect(unauthRes.status).toBe(401);

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(8);
    });

    it('rejects cancellation after the event has already started (400)', async () => {
      const pastEvent = await createSampleEvent({ dateTime: pastDate(1), availableSeats: 10 });
      const booking = await prisma.booking.create({
        data: {
          userId: userOne.id,
          eventId: pastEvent.id,
          tickets: 2,
          totalPrice: 100,
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(400);
      const dbBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(dbBooking.status).toBe('CONFIRMED');
      const dbEvent = await prisma.event.findUnique({ where: { id: pastEvent.id } });
      expect(dbEvent.availableSeats).toBe(10);
    });

    it('rejects double cancellation (409) without restoring seats twice', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.data.booking.id;

      const firstCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(firstCancel.status).toBe(200);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(secondCancel.status).toBe(409);

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(10);
    });

    it('prevents concurrent cancellation requests from restoring seats multiple times', async () => {
      const event = await createSampleEvent({ availableSeats: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking.id;

      const concurrentCancels = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set('Authorization', `Bearer ${userOneToken}`)
        )
      );

      const succeeded = concurrentCancels.filter((r) => r.status === 200);
      const rejected = concurrentCancels.filter((r) => r.status === 409);

      expect(succeeded).toHaveLength(1);
      expect(rejected).toHaveLength(4);

      const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(dbEvent.availableSeats).toBe(10);
    });

    it('returns 404 for unknown booking ID and 400 for invalid booking ID', async () => {
      const notFoundRes = await request(app)
        .post('/api/bookings/999999/cancel')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(notFoundRes.status).toBe(404);

      const badIdRes = await request(app)
        .post('/api/bookings/abc/cancel')
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(badIdRes.status).toBe(400);
    });
  });
});
