const ApiError = require('../utils/ApiError');

/**
 * Handles requests to undefined routes.
 */
const notFoundHandler = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Centralized Express error handler mapping known errors to safe HTTP responses.
 */
const errorMiddleware = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || [];

  // Malformed JSON payload
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request body';
  }

  // Prisma known request errors
  if (err.code === 'P2002') {
    statusCode = 409;
    const target = Array.isArray(err.meta?.target)
      ? err.meta.target.join(', ')
      : err.meta?.target || 'resource';
    message = `Duplicate value violates unique constraint on ${target}`;
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested resource was not found';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Invalid reference to a related resource';
  }

  // JWT verification errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = err.name === 'TokenExpiredError' ? 'Authentication token expired' : 'Invalid authentication token';
  }

  if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal server error';
  }

  const payload = {
    success: false,
    message,
  };

  if (Array.isArray(errors) && errors.length > 0) {
    payload.errors = errors;
  }

  if (process.env.NODE_ENV === 'development' && statusCode === 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};

module.exports = {
  notFoundHandler,
  errorMiddleware,
};
