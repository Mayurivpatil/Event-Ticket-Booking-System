const jwt = require('jsonwebtoken');
const config = require('../config/env');

/**
 * Generates a signed JWT containing essential non-sensitive user claims.
 * @param {{ id: number, email: string, role: string }} user
 * @returns {string}
 */
const signToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );

/**
 * Verifies a JWT string and returns the decoded payload.
 * @param {string} token
 * @returns {object}
 */
const verifyToken = (token) => jwt.verify(token, config.jwtSecret);

module.exports = {
  signToken,
  verifyToken,
};
