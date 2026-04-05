const authService = require('../services/authService');
const { successResponse, errorResponse } = require('../utils/response');

class AuthController {
  async login(req, res) {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password, req.ip);
      return successResponse(res, result, 'Login successful');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  async register(req, res) {
    try {
      const user = await authService.register(req.body);
      return successResponse(res, user, 'User registered successfully', 201);
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  async refresh(req, res) {
    try {
      const { refresh_token } = req.body;
      if (!refresh_token) return errorResponse(res, 'Refresh token required', 400);
      const tokens = await authService.refreshTokens(refresh_token);
      return successResponse(res, tokens, 'Tokens refreshed');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  async logout(req, res) {
    try {
      const { refresh_token } = req.body;
      await authService.logout(refresh_token);
      return successResponse(res, null, 'Logged out successfully');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  async me(req, res) {
    return successResponse(res, req.user, 'Profile retrieved');
  }
}

module.exports = new AuthController();
