const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { signToken } = require('../src/utils/jwt');

describe('Event Management API (/api/events)', () => {
  let adminUser;
  let regularUser;
  let adminToken;
  let userToken;

  const futureDate = (daysFromNow, hours = 18) => {
    const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
    d.setUTCHours(hours, 0, 0, 0);
    return d.toISOString();
  };

  const pastDate = (daysAgo = 5) => {
    const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    return d.toISOString();
  };

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const hash = await bcrypt.hash('Password123!', 10);
    adminUser = await prisma.user.create({
      data: { name: 'Admin User', email: 'admin@events.test', password: hash, role: 'ADMIN' },
    });
    regularUser = await prisma.user.create({
      data: { name: 'Regular User', email: 'user@events.test', password: hash, role: 'USER' },
    });

    adminToken = signToken(adminUser);
    userToken = signToken(regularUser);
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create a new event and normalizes eventCode', async () => {
      const payload = {
        eventCode: '  evt-rock-2027 ',
        name: 'Rock Night Live',
        venue: 'Madison Arena',
        category: 'Concert',
        dateTime: futureDate(10),
        ticketPrice: 75.5,
        availableSeats: 200,
      };

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toMatchObject({
        eventCode: 'EVT-ROCK-2027',
        name: 'Rock Night Live',
        venue: 'Madison Arena',
        category: 'Concert',
        ticketPrice: 75.5,
        availableSeats: 200,
      });
      expect(res.body.data.event.id).toBeDefined();
    });

    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).post('/api/events').send({
        eventCode: 'EVT-UNAUTH',
        name: 'Unauth Event',
        venue: 'Hall A',
        category: 'Conference',
        dateTime: futureDate(5),
        ticketPrice: 20,
        availableSeats: 50,
      });

      expect(res.status).toBe(401);
    });

    it('rejects non-ADMIN USER requests with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-USER',
          name: 'User Event',
          venue: 'Hall A',
          category: 'Conference',
          dateTime: futureDate(5),
          ticketPrice: 20,
          availableSeats: 50,
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      await prisma.event.create({
        data: {
          eventCode: 'EVT-DUP',
          name: 'Existing Event',
          venue: 'Venue 1',
          category: 'Sports',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 30,
          availableSeats: 100,
        },
      });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-dup',
          name: 'Duplicate Event',
          venue: 'Venue 2',
          category: 'Sports',
          dateTime: futureDate(8),
          ticketPrice: 40,
          availableSeats: 80,
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('rejects missing required fields with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Incomplete Event' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
    });

    it('rejects negative ticketPrice and decimal/negative availableSeats with 400', async () => {
      const negPriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-NEG-PRICE',
          name: 'Bad Price',
          venue: 'Hall',
          category: 'Theatre',
          dateTime: futureDate(5),
          ticketPrice: -10,
          availableSeats: 20,
        });
      expect(negPriceRes.status).toBe(400);

      const decSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-DEC-SEATS',
          name: 'Decimal Seats',
          venue: 'Hall',
          category: 'Theatre',
          dateTime: futureDate(5),
          ticketPrice: 25,
          availableSeats: 10.5,
        });
      expect(decSeatsRes.status).toBe(400);

      const negSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-NEG-SEATS',
          name: 'Negative Seats',
          venue: 'Hall',
          category: 'Theatre',
          dateTime: futureDate(5),
          ticketPrice: 25,
          availableSeats: -1,
        });
      expect(negSeatsRes.status).toBe(400);
    });

    it('rejects past or invalid event dates with 400', async () => {
      const pastRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-PAST',
          name: 'Past Event',
          venue: 'Hall',
          category: 'Concert',
          dateTime: pastDate(2),
          ticketPrice: 50,
          availableSeats: 50,
        });
      expect(pastRes.status).toBe(400);

      const invalidDateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BAD-DATE',
          name: 'Bad Date Event',
          venue: 'Hall',
          category: 'Concert',
          dateTime: 'not-a-date',
          ticketPrice: 50,
          availableSeats: 50,
        });
      expect(invalidDateRes.status).toBe(400);
    });

    it('allows boundary values ticketPrice=0 and availableSeats=0', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-FREE-0',
          name: 'Free Community Meetup',
          venue: 'Town Square',
          category: 'Conference',
          dateTime: futureDate(3),
          ticketPrice: 0,
          availableSeats: 0,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.event.ticketPrice).toBe(0);
      expect(res.body.data.event.availableSeats).toBe(0);
    });
  });

  describe('GET /api/events & GET /api/events/:id', () => {
    let upcoming1;
    let upcoming2;
    let upcoming3;

    beforeEach(async () => {
      await prisma.event.create({
        data: {
          eventCode: 'EVT-OLD',
          name: 'Old Past Concert',
          venue: 'Old Hall',
          category: 'Concert',
          dateTime: new Date(pastDate(3)),
          ticketPrice: 30,
          availableSeats: 20,
        },
      });

      upcoming1 = await prisma.event.create({
        data: {
          eventCode: 'EVT-UP-1',
          name: 'Tech Summit',
          venue: 'Convention Center',
          category: 'Conference',
          dateTime: new Date(futureDate(2)),
          ticketPrice: 99.99,
          availableSeats: 150,
        },
      });

      upcoming2 = await prisma.event.create({
        data: {
          eventCode: 'EVT-UP-2',
          name: 'Jazz Evening',
          venue: 'Blue Note Club',
          category: 'Concert',
          dateTime: new Date(futureDate(4)),
          ticketPrice: 45,
          availableSeats: 80,
        },
      });

      upcoming3 = await prisma.event.create({
        data: {
          eventCode: 'EVT-UP-3',
          name: 'Championship Finals',
          venue: 'National Stadium',
          category: 'Sports',
          dateTime: new Date(futureDate(6)),
          ticketPrice: 120,
          availableSeats: 500,
        },
      });
    });

    it('returns only upcoming events ordered by dateTime ascending (public)', async () => {
      const res = await request(app).get('/api/events');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const codes = res.body.data.events.map((e) => e.eventCode);
      expect(codes).toEqual(['EVT-UP-1', 'EVT-UP-2', 'EVT-UP-3']);
      expect(codes).not.toContain('EVT-OLD');
      expect(res.body.data.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
      });
    });

    it('supports pagination parameters on GET /api/events', async () => {
      const page1 = await request(app).get('/api/events?page=1&limit=2');
      expect(page1.status).toBe(200);
      expect(page1.body.data.events).toHaveLength(2);
      expect(page1.body.data.events.map((e) => e.id)).toEqual([upcoming1.id, upcoming2.id]);
      expect(page1.body.data.pagination).toMatchObject({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });

      const page2 = await request(app).get('/api/events?page=2&limit=2');
      expect(page2.status).toBe(200);
      expect(page2.body.data.events).toHaveLength(1);
      expect(page2.body.data.events[0].id).toBe(upcoming3.id);
    });

    it('rejects invalid pagination query parameters with 400', async () => {
      const res = await request(app).get('/api/events?page=0&limit=-1');
      expect(res.status).toBe(400);
    });

    it('returns event details for valid ID via GET /api/events/:id', async () => {
      const res = await request(app).get(`/api/events/${upcoming1.id}`);

      expect(res.status).toBe(200);
      expect(res.body.data.event).toMatchObject({
        id: upcoming1.id,
        eventCode: 'EVT-UP-1',
        name: 'Tech Summit',
        ticketPrice: 99.99,
      });
    });

    it('returns 404 for non-existent event ID and 400 for non-numeric ID', async () => {
      const notFoundRes = await request(app).get('/api/events/999999');
      expect(notFoundRes.status).toBe(404);

      const badIdRes = await request(app).get('/api/events/not-a-number');
      expect(badIdRes.status).toBe(400);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-S-PAST',
            name: 'Past Rock Show',
            venue: 'Arena Alpha',
            category: 'Concert',
            dateTime: new Date(pastDate(2)),
            ticketPrice: 50,
            availableSeats: 100,
          },
          {
            eventCode: 'EVT-S-1',
            name: 'Indie Rock Fest',
            venue: 'Arena Alpha',
            category: 'Concert',
            dateTime: new Date(futureDate(3)),
            ticketPrice: 55,
            availableSeats: 100,
          },
          {
            eventCode: 'EVT-S-2',
            name: 'Classical Symphony',
            venue: 'Grand Theatre',
            category: 'Theatre',
            dateTime: new Date(futureDate(7)),
            ticketPrice: 120,
            availableSeats: 60,
          },
          {
            eventCode: 'EVT-S-3',
            name: 'Rock & Roll Gala',
            venue: 'City Stadium',
            category: 'Concert',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 200,
            availableSeats: 300,
          },
        ],
      });
    });

    it('filters by name and excludes past events', async () => {
      const res = await request(app).get('/api/events/search?name=rock');
      expect(res.status).toBe(200);
      const codes = res.body.data.events.map((e) => e.eventCode);
      expect(codes).toEqual(['EVT-S-1', 'EVT-S-3']);
    });

    it('filters by venue', async () => {
      const res = await request(app).get('/api/events/search?venue=Grand');
      expect(res.status).toBe(200);
      expect(res.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-S-2']);
    });

    it('filters by category', async () => {
      const res = await request(app).get('/api/events/search?category=Theatre');
      expect(res.status).toBe(200);
      expect(res.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-S-2']);
    });

    it('filters by date range (startDate and endDate)', async () => {
      const start = futureDate(5);
      const end = futureDate(10);
      const res = await request(app).get(
        `/api/events/search?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`
      );

      expect(res.status).toBe(200);
      expect(res.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-S-2']);
    });

    it('filters by minPrice and maxPrice', async () => {
      const res = await request(app).get('/api/events/search?minPrice=50&maxPrice=130');
      expect(res.status).toBe(200);
      expect(res.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-S-1', 'EVT-S-2']);
    });

    it('combines multiple filters with pagination', async () => {
      const res = await request(app).get(
        `/api/events/search?name=rock&category=Concert&minPrice=50&maxPrice=150&page=1&limit=5`
      );

      expect(res.status).toBe(200);
      expect(res.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-S-1']);
      expect(res.body.data.pagination.total).toBe(1);
    });

    it('rejects invalid price range or date range filters with 400', async () => {
      const badPriceRange = await request(app).get('/api/events/search?minPrice=200&maxPrice=50');
      expect(badPriceRange.status).toBe(400);

      const badPriceVal = await request(app).get('/api/events/search?minPrice=-5');
      expect(badPriceVal.status).toBe(400);

      const badDateRange = await request(app).get(
        `/api/events/search?startDate=${encodeURIComponent(futureDate(10))}&endDate=${encodeURIComponent(futureDate(2))}`
      );
      expect(badDateRange.status).toBe(400);
    });

    it('includes exact boundary startDate/endDate matches and excludes past-only ranges', async () => {
      const exactDate = futureDate(7);
      const exactRes = await request(app).get(
        `/api/events/search?startDate=${encodeURIComponent(exactDate)}&endDate=${encodeURIComponent(exactDate)}`
      );
      expect(exactRes.status).toBe(200);
      expect(exactRes.body.data.events.map((e) => e.eventCode)).toEqual(['EVT-S-2']);

      const pastOnlyRes = await request(app).get(
        `/api/events/search?endDate=${encodeURIComponent(pastDate(1))}`
      );
      expect(pastOnlyRes.status).toBe(200);
      expect(pastOnlyRes.body.data.events).toEqual([]);
    });
  });

  describe('PUT /api/events/:id', () => {
    let event1;
    let event2;

    beforeEach(async () => {
      event1 = await prisma.event.create({
        data: {
          eventCode: 'EVT-EDIT-1',
          name: 'Original Event',
          venue: 'Old Venue',
          category: 'Conference',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 40,
          availableSeats: 100,
        },
      });
      event2 = await prisma.event.create({
        data: {
          eventCode: 'EVT-EDIT-2',
          name: 'Second Event',
          venue: 'Venue 2',
          category: 'Sports',
          dateTime: new Date(futureDate(6)),
          ticketPrice: 60,
          availableSeats: 50,
        },
      });
    });

    it('allows ADMIN to update event details and keep own eventCode', async () => {
      const res = await request(app)
        .put(`/api/events/${event1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-EDIT-1',
          name: 'Updated Event Name',
          ticketPrice: 55.25,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.event).toMatchObject({
        id: event1.id,
        eventCode: 'EVT-EDIT-1',
        name: 'Updated Event Name',
        ticketPrice: 55.25,
      });
    });

    it('rejects duplicate eventCode during update with 409', async () => {
      const res = await request(app)
        .put(`/api/events/${event1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: event2.eventCode });

      expect(res.status).toBe(409);
    });

    it('rejects non-ADMIN or unauthenticated update attempts (403 / 401)', async () => {
      const userRes = await request(app)
        .put(`/api/events/${event1.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' });
      expect(userRes.status).toBe(403);

      const unauthRes = await request(app)
        .put(`/api/events/${event1.id}`)
        .send({ name: 'Unauth Name' });
      expect(unauthRes.status).toBe(401);
    });

    it('returns 404 when updating non-existent event and 400 for invalid fields', async () => {
      const notFoundRes = await request(app)
        .put('/api/events/999999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost Event' });
      expect(notFoundRes.status).toBe(404);

      const badPayloadRes = await request(app)
        .put(`/api/events/${event1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: -20 });
      expect(badPayloadRes.status).toBe(400);

      const emptyPayloadRes = await request(app)
        .put(`/api/events/${event1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});
      expect(emptyPayloadRes.status).toBe(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    let eventWithoutBookings;
    let eventWithBookings;

    beforeEach(async () => {
      eventWithoutBookings = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-FREE',
          name: 'Deletable Event',
          venue: 'Hall B',
          category: 'Theatre',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 35,
          availableSeats: 40,
        },
      });

      eventWithBookings = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-BOOKED',
          name: 'Booked Event',
          venue: 'Hall C',
          category: 'Concert',
          dateTime: new Date(futureDate(8)),
          ticketPrice: 80,
          availableSeats: 98,
        },
      });

      await prisma.booking.create({
        data: {
          userId: regularUser.id,
          eventId: eventWithBookings.id,
          tickets: 2,
          totalPrice: 160,
          status: 'CONFIRMED',
        },
      });
    });

    it('allows ADMIN to delete an event with no bookings', async () => {
      const res = await request(app)
        .delete(`/api/events/${eventWithoutBookings.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const checkDb = await prisma.event.findUnique({ where: { id: eventWithoutBookings.id } });
      expect(checkDb).toBeNull();
    });

    it('prevents deleting an event that has existing bookings with 409 Conflict', async () => {
      const res = await request(app)
        .delete(`/api/events/${eventWithBookings.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);

      const stillExists = await prisma.event.findUnique({ where: { id: eventWithBookings.id } });
      expect(stillExists).not.toBeNull();
    });

    it('rejects non-ADMIN and unauthenticated delete attempts (403 / 401)', async () => {
      const userRes = await request(app)
        .delete(`/api/events/${eventWithoutBookings.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);

      const unauthRes = await request(app).delete(`/api/events/${eventWithoutBookings.id}`);
      expect(unauthRes.status).toBe(401);
    });

    it('returns 404 when deleting a non-existent event', async () => {
      const res = await request(app)
        .delete('/api/events/999999')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });
});
