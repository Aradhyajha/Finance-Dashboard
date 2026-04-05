const dashboardService = require('../services/dashboardService');
const { successResponse, errorResponse } = require('../utils/response');

class DashboardController {
  getSummary(req, res) {
    try {
      const { start_date, end_date } = req.query;
      const data = dashboardService.getSummary({ start_date, end_date });
      return successResponse(res, data, 'Summary retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getCategoryBreakdown(req, res) {
    try {
      const { type, start_date, end_date } = req.query;
      const data = dashboardService.getCategoryBreakdown({ type, start_date, end_date });
      return successResponse(res, data, 'Category breakdown retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getMonthlyTrends(req, res) {
    try {
      const months = parseInt(req.query.months) || 12;
      if (months < 1 || months > 24) return errorResponse(res, 'months must be 1-24', 400);
      const data = dashboardService.getMonthlyTrends({ months });
      return successResponse(res, data, 'Monthly trends retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getWeeklyTrends(req, res) {
    try {
      const weeks = parseInt(req.query.weeks) || 8;
      if (weeks < 1 || weeks > 52) return errorResponse(res, 'weeks must be 1-52', 400);
      const data = dashboardService.getWeeklyTrends({ weeks });
      return successResponse(res, data, 'Weekly trends retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getRecentActivity(req, res) {
    try {
      const limit = parseInt(req.query.limit) || 10;
      const { type } = req.query;
      if (limit < 1 || limit > 50) return errorResponse(res, 'limit must be 1-50', 400);
      const data = dashboardService.getRecentActivity({ limit, type });
      return successResponse(res, data, 'Recent activity retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getTopCategories(req, res) {
    try {
      const { type = 'expense', limit = 5, start_date, end_date } = req.query;
      const data = dashboardService.getTopCategories({ type, limit: parseInt(limit), start_date, end_date });
      return successResponse(res, data, 'Top categories retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getCashFlowForecast(req, res) {
    try {
      const months = parseInt(req.query.months) || 3;
      if (months < 1 || months > 12) return errorResponse(res, 'months must be 1-12', 400);
      const data = dashboardService.getCashFlowForecast({ months });
      return successResponse(res, data, 'Cash flow forecast retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }
}

module.exports = new DashboardController();
