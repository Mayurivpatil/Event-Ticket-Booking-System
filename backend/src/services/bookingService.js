const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { buildPaginationMeta } = require('../utils/pagination');
const { formatEvent } = require('./eventService');

const formatBooking = (booking) => ({
  id: booking.id,
  userId: booking.userId,
  eventId: booking.eventId,
  tickets: booking.tickets,
  totalPrice: Number(booking.totalPrice),
  bookedAt: booking.bookedAt,
  status: booking.status,
  ...(booking.event ? { event: formatEvent(booking.event) } : {}),
});

const addSeatsToEvent = async (eventId, seats) => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.event.findUnique({ where: { id: eventId } });
    if (!existing) {
      throw new ApiError(404, 'Event not found');
    }

    const updated = await tx.event.update({
      where: { id: eventId },
      data: { availableSeats: { increment: seats } },
    });

    return formatEvent(updated);
  });
};

const bookEventTickets = async ({ userId, eventId, tickets }) => {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const now = new Date();
    if (new Date(event.dateTime).getTime() <= now.getTime()) {
      throw new ApiError(400, 'Cannot book tickets for a past or already-started event');
    }

    const updateResult = await tx.event.updateMany({
      where: {
        id: eventId,
        availableSeats: { gte: tickets },
        dateTime: { gt: now },
      },
      data: {
        availableSeats: { decrement: tickets },
      },
    });

    if (updateResult.count === 0) {
      throw new ApiError(409, 'Not enough seats available for this booking');
    }

    const totalPrice = event.ticketPrice.mul(tickets);

    const booking = await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice,
        status: 'CONFIRMED',
      },
      include: { event: true },
    });

    return formatBooking(booking);
  });
};

const getUserBookings = async (userId, { page, limit }) => {
  const where = { userId };
  const skip = (page - 1) * limit;

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    bookings: bookings.map(formatBooking),
    pagination: buildPaginationMeta(page, limit, total),
  };
};

const cancelUserBooking = async ({ userId, bookingId }) => {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    if (!existing) {
      throw new ApiError(404, 'Booking not found');
    }

    if (existing.userId !== userId) {
      throw new ApiError(403, 'You can only cancel your own bookings');
    }

    if (existing.status === 'CANCELLED') {
      throw new ApiError(409, 'Booking has already been cancelled');
    }

    if (new Date(existing.event.dateTime).getTime() <= Date.now()) {
      throw new ApiError(400, 'Cannot cancel booking after the event has started');
    }

    const cancelUpdate = await tx.booking.updateMany({
      where: {
        id: bookingId,
        userId,
        status: 'CONFIRMED',
      },
      data: {
        status: 'CANCELLED',
      },
    });

    if (cancelUpdate.count === 0) {
      throw new ApiError(409, 'Booking has already been cancelled');
    }

    await tx.event.update({
      where: { id: existing.eventId },
      data: { availableSeats: { increment: existing.tickets } },
    });

    const updatedBooking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    return formatBooking(updatedBooking);
  });
};

module.exports = {
  addSeatsToEvent,
  bookEventTickets,
  getUserBookings,
  cancelUserBooking,
  formatBooking,
};
