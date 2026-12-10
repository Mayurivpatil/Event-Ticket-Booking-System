const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/jwt');

const BCRYPT_SALT_ROUNDS = 10;

const sanitizeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const buildAuthResponse = (userRecord) => {
  const user = sanitizeUser(userRecord);
  const token = signToken(user);
  return { user, token };
};

/**
 * Registers a new public user. Always assigns USER role regardless of input.
 * @param {{ name: string, email: string, password: string }} input
 */
const registerUser = async ({ name, email, password }) => {
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  try {
    const createdUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: 'USER',
      },
    });

    return buildAuthResponse(createdUser);
  } catch (error) {
    if (error.code === 'P2002') {
      throw new ApiError(409, 'An account with this email already exists');
    }
    throw error;
  }
};

/**
 * Authenticates a user by email and password and issues a JWT.
 * @param {{ email: string, password: string }} input
 */
const loginUser = async ({ email, password }) => {
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (!existingUser) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(password, existingUser.password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  return buildAuthResponse(existingUser);
};

module.exports = {
  registerUser,
  loginUser,
  sanitizeUser,
};
