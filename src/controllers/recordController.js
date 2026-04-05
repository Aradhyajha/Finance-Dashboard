const recordService = require('../services/recordService');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

class RecordController {
  getAll(req, res) {
    try {
      const { page = 1, limit = 20, type, category, start_date, end_date,
              min_amount, max_amount, search, sort_by, sort_order } = req.query;

      const { records, total } = recordService.getAll({
        page: parseInt(page), limit: parseInt(limit),
        type, category, start_date, end_date,
        min_amount, max_amount, search, sort_by, sort_order
      });

      return paginatedResponse(res, records, total, page, limit, 'Records retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getById(req, res) {
    try {
      const record = recordService.getById(req.params.id);
      return successResponse(res, record, 'Record retrieved');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  create(req, res) {
    try {
      const record = recordService.create(req.body, req.user.id);
      return successResponse(res, record, 'Record created', 201);
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  update(req, res) {
    try {
      const record = recordService.update(req.params.id, req.body, req.user.id);
      return successResponse(res, record, 'Record updated');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  delete(req, res) {
    try {
      const result = recordService.softDelete(req.params.id, req.user.id);
      return successResponse(res, result, 'Record deleted (soft delete)');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  restore(req, res) {
    try {
      const record = recordService.restore(req.params.id);
      return successResponse(res, record, 'Record restored');
    } catch (err) {
      return errorResponse(res, err.message, err.status || 500);
    }
  }

  getCategories(req, res) {
    return successResponse(res, recordService.getCategories(), 'Categories retrieved');
  }
}

module.exports = new RecordController();
