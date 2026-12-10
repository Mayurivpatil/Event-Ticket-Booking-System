const ApiError = require('../utils/ApiError');

/**
 * Parses and validates a positive integer path/query parameter.
 * @param {unknown} rawValue
 * @param {string} fieldName
 * @returns {number}
 */
const parsePositiveInt = (rawValue, fieldName) => {
  const num = Number(rawValue);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ApiError(400, `${fieldName} must be a positive whole number`);
  }
  return num;
};

const validateEventCode = (raw, errors) => {
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (!code) {
    errors.push({ field: 'eventCode', message: 'eventCode is required' });
  } else if (code.length < 2 || code.length > 50) {
    errors.push({ field: 'eventCode', message: 'eventCode must be between 2 and 50 characters' });
  }
  return code;
};

const validateTextField = (raw, fieldName, maxLen, errors) => {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    errors.push({ field: fieldName, message: `${fieldName} is required` });
  } else if (value.length < 2 || value.length > maxLen) {
    errors.push({
      field: fieldName,
      message: `${fieldName} must be between 2 and ${maxLen} characters`,
    });
  }
  return value;
};

const validateFutureDateTime = (raw, errors) => {
  if (raw === undefined || raw === null || raw === '') {
    errors.push({ field: 'dateTime', message: 'dateTime is required' });
    return null;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field: 'dateTime', message: 'dateTime must be a valid ISO date/time' });
    return null;
  }
  if (parsed.getTime() <= Date.now()) {
    errors.push({ field: 'dateTime', message: 'dateTime must be in the future' });
    return null;
  }
  return parsed;
};

const validateTicketPrice = (raw, errors) => {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') {
    errors.push({ field: 'ticketPrice', message: 'ticketPrice is required' });
    return null;
  }
  const price = Number(raw);
  if (!Number.isFinite(price) || price < 0) {
    errors.push({ field: 'ticketPrice', message: 'ticketPrice must be a non-negative number' });
    return null;
  }
  return Math.round(price * 100) / 100;
};

const validateAvailableSeats = (raw, errors) => {
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') {
    errors.push({ field: 'availableSeats', message: 'availableSeats is required' });
    return null;
  }
  const seats = Number(raw);
  if (!Number.isInteger(seats) || seats < 0) {
    errors.push({
      field: 'availableSeats',
      message: 'availableSeats must be a whole number greater than or equal to 0',
    });
    return null;
  }
  return seats;
};

const FIELD_VALIDATORS = {
  eventCode: validateEventCode,
  name: (raw, errors) => validateTextField(raw, 'name', 200, errors),
  venue: (raw, errors) => validateTextField(raw, 'venue', 200, errors),
  category: (raw, errors) => validateTextField(raw, 'category', 80, errors),
  dateTime: validateFutureDateTime,
  ticketPrice: validateTicketPrice,
  availableSeats: validateAvailableSeats,
};

/**
 * Validates all required fields for creating a new event.
 * @param {object} body
 */
const validateCreateEventInput = (body = {}) => {
  const errors = [];
  const data = {};

  for (const [field, validator] of Object.entries(FIELD_VALIDATORS)) {
    data[field] = validator(body[field], errors);
  }

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }

  return data;
};

/**
 * Validates partial update payload for updating an existing event.
 * @param {object} body
 */
const validateUpdateEventInput = (body = {}) => {
  const suppliedFields = Object.keys(FIELD_VALIDATORS).filter((key) => body[key] !== undefined);
  if (suppliedFields.length === 0) {
    throw new ApiError(400, 'Provide at least one valid field to update');
  }

  const errors = [];
  const data = {};

  for (const field of suppliedFields) {
    data[field] = FIELD_VALIDATORS[field](body[field], errors);
  }

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }

  return data;
};

/**
 * Validates and normalizes pagination query parameters.
 * @param {object} query
 */
const validatePaginationQuery = (query = {}) => {
  const errors = [];
  let page = 1;
  let limit = 10;

  if (query.page !== undefined) {
    const parsedPage = Number(query.page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      errors.push({ field: 'page', message: 'page must be a positive whole number' });
    } else {
      page = parsedPage;
    }
  }

  if (query.limit !== undefined) {
    const parsedLimit = Number(query.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      errors.push({ field: 'limit', message: 'limit must be a whole number between 1 and 100' });
    } else {
      limit = parsedLimit;
    }
  }

  if (errors.length > 0) {
    throw new ApiError(400, 'Invalid pagination parameters', errors);
  }

  return { page, limit };
};

const parseQueryDate = (raw, fieldName, isEndOfDay, errors) => {
  if (raw === undefined || raw === '') return undefined;
  const str = String(raw).trim();
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) {
    errors.push({ field: fieldName, message: `${fieldName} must be a valid date` });
    return undefined;
  }
  if (isEndOfDay && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
};

const parseQueryPrice = (raw, fieldName, errors) => {
  if (raw === undefined || raw === '') return undefined;
  const price = Number(raw);
  if (!Number.isFinite(price) || price < 0) {
    errors.push({ field: fieldName, message: `${fieldName} must be a non-negative number` });
    return undefined;
  }
  return price;
};

/**
 * Validates search and filter query parameters for upcoming events.
 * @param {object} query
 */
const validateSearchQuery = (query = {}) => {
  const { page, limit } = validatePaginationQuery(query);
  const errors = [];

  const name = typeof query.name === 'string' ? query.name.trim() : '';
  const venue = typeof query.venue === 'string' ? query.venue.trim() : '';
  const category = typeof query.category === 'string' ? query.category.trim() : '';

  const startDate = parseQueryDate(query.startDate, 'startDate', false, errors);
  const endDate = parseQueryDate(query.endDate, 'endDate', true, errors);
  const minPrice = parseQueryPrice(query.minPrice, 'minPrice', errors);
  const maxPrice = parseQueryPrice(query.maxPrice, 'maxPrice', errors);

  if (startDate && endDate && startDate.getTime() > endDate.getTime()) {
    errors.push({ field: 'dateRange', message: 'startDate cannot be after endDate' });
  }

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    errors.push({ field: 'priceRange', message: 'minPrice cannot be greater than maxPrice' });
  }

  if (errors.length > 0) {
    throw new ApiError(400, 'Invalid search filter parameters', errors);
  }

  return {
    name: name || undefined,
    venue: venue || undefined,
    category: category || undefined,
    startDate,
    endDate,
    minPrice,
    maxPrice,
    page,
    limit,
  };
};

module.exports = {
  parsePositiveInt,
  validateCreateEventInput,
  validateUpdateEventInput,
  validatePaginationQuery,
  validateSearchQuery,
};
