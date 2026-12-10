const express = require('express');
const {
  createEvent,
  listEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
} = require('../controllers/eventController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Public event browsing & search (/search must precede /:id)
router.get('/', listEvents);
router.get('/search', searchEvents);
router.get('/:id', getEventById);

// Admin-only event management
router.post('/', authenticate, authorizeRoles('ADMIN'), createEvent);
router.put('/:id', authenticate, authorizeRoles('ADMIN'), updateEvent);
router.delete('/:id', authenticate, authorizeRoles('ADMIN'), deleteEvent);

module.exports = router;
