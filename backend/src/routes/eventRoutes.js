const express = require('express');
const {
  createEvent,
  listEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
} = require('../controllers/eventController');
const { addSeats, bookEvent } = require('../controllers/bookingController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Public event browsing & search (/search must precede /:id)
router.get('/', listEvents);
router.get('/search', searchEvents);
router.get('/:id', getEventById);

// Authenticated user ticket booking
router.post('/:id/book', authenticate, bookEvent);

// Admin-only event & seat management
router.post('/', authenticate, authorizeRoles('ADMIN'), createEvent);
router.put('/:id', authenticate, authorizeRoles('ADMIN'), updateEvent);
router.delete('/:id', authenticate, authorizeRoles('ADMIN'), deleteEvent);
router.post('/:id/add-seats', authenticate, authorizeRoles('ADMIN'), addSeats);

module.exports = router;
