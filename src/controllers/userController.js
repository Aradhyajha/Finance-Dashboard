const userService = require('../services/userService');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');
const { body } = require('express-validator');

class UserController {
  getAll(req, res) {
    try {
      const { page = 1, limit = 20, role, status, search } = req.query;
      const { users, total } = userService.getAll({ page: parseInt(page), limit: parseInt(limit), role, status, search });
      return paginatedResponse(res, users, total, page, limit, 'Users retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getById(req, res) {
    try {
      const user = userService.getById(req.params.id);
      return successResponse(res, user, 'User retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  update(req, res) {
    try {
      const user = userService.update(req.params.id, req.body, req.user.id);
      return successResponse(res, user, 'User updated');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  async changePassword(req, res) {
    try {
      const { current_password, new_password } = req.body;
      if (!current_password || !new_password) {
        return errorResponse(res, 'current_password and new_password are required', 400);
      }
      if (new_password.length < 8) {
        return errorResponse(res, 'New password must be at least 8 characters', 400);
      }
      await userService.changePassword(req.user.id, current_password, new_password);
      return successResponse(res, null, 'Password changed successfully');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getActivity(req, res) {
    try {
      const targetId = req.params.id || req.user.id;
      // Non-admins can only see their own activity
      if (req.user.role !== 'admin' && targetId !== req.user.id) {
        return errorResponse(res, 'Access denied', 403);
      }
      const activity = userService.getActivity(targetId);
      return successResponse(res, activity, 'Activity retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }
}

module.exports = new UserController();
