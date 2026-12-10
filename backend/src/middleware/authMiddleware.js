const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken } = require('../utils/jwt');
const { sanitizeUser } = require('../services/authService');

/**
 * Verifies the Bearer JWT and attaches the active database user to req.user.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token is required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token is required');
  }

  const decoded = verifyToken(token);
  const user = await prisma.user.findUnique({ where: { id: decoded.id } });

  if (!user) {
    throw new ApiError(401, 'User associated with this token no longer exists');
  }

  req.user = sanitizeUser(user);
  next();
});

/**
 * Restricts route access to users matching one of the allowed roles.
 * @param {...string} allowedRoles
 */
const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  }
  return next();
};

module.exports = {
  authenticate,
  authorizeRoles,
};
