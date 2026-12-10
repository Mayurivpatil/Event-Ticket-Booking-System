const ApiError = require('../utils/ApiError');

const UPDATABLE_FIELDS = [
  'eventCode',
  'name',
  'venue',
  'category',
  'dateTime',
  'ticketPrice',
  'availableSeats',
];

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

const validateCreateEventInput = (body = {}) => {
  const errors = [];
  const eventCode = validateEventCode(body.eventCode, errors);
  const name = validateTextField(body.name, 'name', 200, errors);
  const venue = validateTextField(body.venue, 'venue', 200, errors);
  const category = validateTextField(body.category, 'category', 80, errors);
  const dateTime = validateFutureDateTime(body.dateTime, errors);
  const ticketPrice = validateTicketPrice(body.ticketPrice, errors);
  const availableSeats = validateAvailableSeats(body.availableSeats, errors);

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }

  return {
    eventCode,
    name,
    venue,
    category,
    dateTime,
    ticketPrice,
    availableSeats,
  };
};

const validateUpdateEventInput = (body = {}) => {
  const suppliedKeys = UPDATABLE_FIELDS.filter((key) => body[key] !== undefined);
  if (suppliedKeys.length === 0) {
    throw new ApiError(400, 'Provide at least one valid field to update');
  }

  const errors = [];
  const data = {};

  if (body.eventCode !== undefined) {
    data.eventCode = validateEventCode(body.eventCode, errors);
  }
  if (body.name !== undefined) {
    data.name = validateTextField(body.name, 'name', 200, errors);
  }
  if (body.venue !== undefined) {
    data.venue = validateTextField(body.venue, 'venue', 200, errors);
  }
  if (body.category !== undefined) {
    data.category = validateTextField(body.category, 'category', 80, errors);
  }
  if (body.dateTime !== undefined) {
    data.dateTime = validateFutureDateTime(body.dateTime, errors);
  }
  if (body.ticketPrice !== undefined) {
    data.ticketPrice = validateTicketPrice(body.ticketPrice, errors);
  }
  if (body.availableSeats !== undefined) {
    data.availableSeats = validateAvailableSeats(body.availableSeats, errors);
  }

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }

  return data;
};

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
