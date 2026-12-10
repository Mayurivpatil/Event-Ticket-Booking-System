const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

const formatEvent = (event) => ({
  id: event.id,
  eventCode: event.eventCode,
  name: event.name,
  venue: event.venue,
  category: event.category,
  dateTime: event.dateTime,
  ticketPrice: Number(event.ticketPrice),
  availableSeats: event.availableSeats,
  createdAt: event.createdAt,
  updatedAt: event.updatedAt,
});

const buildPagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

const createEvent = async (data) => {
  const existing = await prisma.event.findUnique({ where: { eventCode: data.eventCode } });
  if (existing) {
    throw new ApiError(409, `An event with code '${data.eventCode}' already exists`);
  }

  try {
    const created = await prisma.event.create({ data });
    return formatEvent(created);
  } catch (error) {
    if (error.code === 'P2002') {
      throw new ApiError(409, `An event with code '${data.eventCode}' already exists`);
    }
    throw error;
  }
};

const listUpcomingEvents = async ({ page, limit }) => {
  const where = {
    dateTime: {
      gt: new Date(),
    },
  };

  const skip = (page - 1) * limit;
  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
      skip,
      take: limit,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    events: events.map(formatEvent),
    pagination: buildPagination(page, limit, total),
  };
};

const searchUpcomingEvents = async ({
  name,
  venue,
  category,
  startDate,
  endDate,
  minPrice,
  maxPrice,
  page,
  limit,
}) => {
  const now = new Date();
  const minDate = startDate && startDate.getTime() > now.getTime() ? startDate : now;

  const dateTimeFilter = { gt: minDate };
  if (endDate) {
    dateTimeFilter.lte = endDate;
  }

  const where = {
    dateTime: dateTimeFilter,
  };

  if (name) {
    where.name = { contains: name };
  }
  if (venue) {
    where.venue = { contains: venue };
  }
  if (category) {
    where.category = { equals: category };
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    where.ticketPrice = {};
    if (minPrice !== undefined) {
      where.ticketPrice.gte = minPrice;
    }
    if (maxPrice !== undefined) {
      where.ticketPrice.lte = maxPrice;
    }
  }

  const skip = (page - 1) * limit;
  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
      skip,
      take: limit,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    events: events.map(formatEvent),
    pagination: buildPagination(page, limit, total),
  };
};

const getEventById = async (id) => {
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }
  return formatEvent(event);
};

const updateEvent = async (id, data) => {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Event not found');
  }

  if (data.eventCode && data.eventCode !== existing.eventCode) {
    const duplicate = await prisma.event.findUnique({ where: { eventCode: data.eventCode } });
    if (duplicate && duplicate.id !== id) {
      throw new ApiError(409, `An event with code '${data.eventCode}' already exists`);
    }
  }

  try {
    const updated = await prisma.event.update({
      where: { id },
      data,
    });
    return formatEvent(updated);
  } catch (error) {
    if (error.code === 'P2002') {
      throw new ApiError(409, `An event with code '${data.eventCode}' already exists`);
    }
    throw error;
  }
};

const deleteEvent = async (id) => {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.event.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, 'Event not found');
    }

    const bookingCount = await tx.booking.count({ where: { eventId: id } });
    if (bookingCount > 0) {
      throw new ApiError(409, 'Cannot delete event because bookings already exist for it');
    }

    await tx.event.delete({ where: { id } });
  });
};

module.exports = {
  createEvent,
  listUpcomingEvents,
  searchUpcomingEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  formatEvent,
};
