const ApiError = require('../utils/ApiError');

const validateWholeNumberAtLeastOne = (rawValue, fieldName) => {
  if (
    rawValue === undefined ||
    rawValue === null ||
    rawValue === '' ||
    typeof rawValue === 'boolean'
  ) {
    throw new ApiError(400, `${fieldName} must be a whole number of at least 1`, [
      { field: fieldName, message: `${fieldName} is required and must be a whole number >= 1` },
    ]);
  }

  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new ApiError(400, `${fieldName} must be a whole number of at least 1`, [
      { field: fieldName, message: `${fieldName} must be a whole number of at least 1` },
    ]);
  }

  return parsed;
};

const validateBookTicketsInput = (body = {}) => validateWholeNumberAtLeastOne(body.tickets, 'tickets');

const validateAddSeatsInput = (body = {}) => validateWholeNumberAtLeastOne(body.seats, 'seats');

module.exports = {
  validateBookTicketsInput,
  validateAddSeatsInput,
};
