const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { parsePositiveInt, validatePaginationQuery } = require('../validators/eventValidator');
const { validateBookTicketsInput, validateAddSeatsInput } = require('../validators/bookingValidator');
const bookingService = require('../services/bookingService');

const addSeats = asyncHandler(async (req, res) => {
  const eventId = parsePositiveInt(req.params.id, 'Event ID');
  const seats = validateAddSeatsInput(req.body);
  const event = await bookingService.addSeatsToEvent(eventId, seats);

  return sendSuccess(res, 200, 'Seats added successfully', { event });
});

const bookEvent = asyncHandler(async (req, res) => {
  const eventId = parsePositiveInt(req.params.id, 'Event ID');
  const tickets = validateBookTicketsInput(req.body);
  const booking = await bookingService.bookEventTickets({
    userId: req.user.id,
    eventId,
    tickets,
  });

  return sendSuccess(res, 201, 'Tickets booked successfully', { booking });
});

const getMyBookings = asyncHandler(async (req, res) => {
  const pagination = validatePaginationQuery(req.query);
  const result = await bookingService.getUserBookings(req.user.id, pagination);

  return sendSuccess(res, 200, 'Bookings fetched successfully', result);
});

const cancelBooking = asyncHandler(async (req, res) => {
  const bookingId = parsePositiveInt(req.params.id, 'Booking ID');
  const booking = await bookingService.cancelUserBooking({
    userId: req.user.id,
    bookingId,
  });

  return sendSuccess(res, 200, 'Booking cancelled successfully', { booking });
});

module.exports = {
  addSeats,
  bookEvent,
  getMyBookings,
  cancelBooking,
};
