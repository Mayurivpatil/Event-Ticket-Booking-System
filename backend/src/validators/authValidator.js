const ApiError = require('../utils/ApiError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalizes and validates an email address, pushing errors if invalid.
 * @param {unknown} rawEmail
 * @param {Array<{ field: string, message: string }>} errors
 * @returns {string}
 */
const normalizeAndValidateEmail = (rawEmail, errors) => {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (!email) {
    errors.push({ field: 'email', message: 'Email is required' });
  } else if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  return email;
};

/**
 * Validates and normalizes user registration input.
 * @param {object} body
 * @returns {{ name: string, email: string, password: string }}
 */
const validateRegisterInput = (body = {}) => {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = normalizeAndValidateEmail(body.email, errors);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name) {
    errors.push({ field: 'name', message: 'Name is required' });
  } else if (name.length < 2 || name.length > 100) {
    errors.push({ field: 'name', message: 'Name must be between 2 and 100 characters' });
  }

  if (!password || password.trim().length === 0) {
    errors.push({ field: 'password', message: 'Password is required' });
  } else if (password.length < 6 || password.length > 128) {
    errors.push({
      field: 'password',
      message: 'Password must be between 6 and 128 characters long',
    });
  }

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }

  return { name, email, password };
};

/**
 * Validates and normalizes user login input.
 * @param {object} body
 * @returns {{ email: string, password: string }}
 */
const validateLoginInput = (body = {}) => {
  const errors = [];
  const email = normalizeAndValidateEmail(body.email, errors);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!password) {
    errors.push({ field: 'password', message: 'Password is required' });
  }

  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }

  return { email, password };
};

module.exports = {
  validateRegisterInput,
  validateLoginInput,
};
