const ApiError = require('../utils/ApiError');

/**
 * Wraps an async route/controller handler and forwards rejections to Express error middleware.
 * @param {Function} fn
 * @returns {Function}
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
