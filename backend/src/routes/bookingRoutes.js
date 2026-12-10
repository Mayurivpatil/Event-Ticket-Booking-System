const express = require('express');
const { getMyBookings, cancelBooking } = require('../controllers/bookingController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/me', getMyBookings);
router.post('/:id/cancel', cancelBooking);

module.exports = router;
