const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const {
  parsePositiveInt,
  validateCreateEventInput,
  validateUpdateEventInput,
  validatePaginationQuery,
  validateSearchQuery,
} = require('../validators/eventValidator');
const eventService = require('../services/eventService');

const createEvent = asyncHandler(async (req, res) => {
  const validatedData = validateCreateEventInput(req.body);
  const event = await eventService.createEvent(validatedData);

  return sendSuccess(res, 201, 'Event created successfully', { event });
});

const listEvents = asyncHandler(async (req, res) => {
  const pagination = validatePaginationQuery(req.query);
  const result = await eventService.listUpcomingEvents(pagination);

  return sendSuccess(res, 200, 'Upcoming events fetched successfully', result);
});

const searchEvents = asyncHandler(async (req, res) => {
  const filters = validateSearchQuery(req.query);
  const result = await eventService.searchUpcomingEvents(filters);

  return sendSuccess(res, 200, 'Events filtered successfully', result);
});

const getEventById = asyncHandler(async (req, res) => {
  const eventId = parsePositiveInt(req.params.id, 'Event ID');
  const event = await eventService.getEventById(eventId);

  return sendSuccess(res, 200, 'Event details fetched successfully', { event });
});

const updateEvent = asyncHandler(async (req, res) => {
  const eventId = parsePositiveInt(req.params.id, 'Event ID');
  const validatedData = validateUpdateEventInput(req.body);
  const event = await eventService.updateEvent(eventId, validatedData);

  return sendSuccess(res, 200, 'Event updated successfully', { event });
});

const deleteEvent = asyncHandler(async (req, res) => {
  const eventId = parsePositiveInt(req.params.id, 'Event ID');
  await eventService.deleteEvent(eventId);

  return sendSuccess(res, 200, 'Event deleted successfully');
});

module.exports = {
  createEvent,
  listEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
