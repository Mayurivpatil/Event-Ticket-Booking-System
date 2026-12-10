const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { validateRegisterInput, validateLoginInput } = require('../validators/authValidator');
const { registerUser, loginUser } = require('../services/authService');

const register = asyncHandler(async (req, res) => {
  const validatedData = validateRegisterInput(req.body);
  const result = await registerUser(validatedData);

  return sendSuccess(res, 201, 'User registered successfully', result);
});

const login = asyncHandler(async (req, res) => {
  const validatedData = validateLoginInput(req.body);
  const result = await loginUser(validatedData);

  return sendSuccess(res, 200, 'Login successful', result);
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, 'Authenticated user fetched successfully', {
    user: req.user,
  });
});

module.exports = {
  register,
  login,
  getMe,
};
