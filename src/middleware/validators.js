const { body, param, query, validationResult } = require('express-validator');
const { errorResponse } = require('../utils/response');

// Middleware to check validation results
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map(e => ({
      field: e.path,
      message: e.msg,
      value: e.value
    }));
    return errorResponse(res, 'Validation failed', 422, formatted);
  }
  next();
}

// Auth validators
const loginValidators = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

const registerValidators = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number'),
  body('full_name').trim().notEmpty().withMessage('Full name is required').isLength({ max: 100 }),
  body('role')
    .optional()
    .isIn(['viewer', 'analyst', 'admin'])
    .withMessage('Role must be viewer, analyst, or admin')
];

// User validators
const updateUserValidators = [
  body('full_name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('role').optional().isIn(['viewer', 'analyst', 'admin']),
  body('status').optional().isIn(['active', 'inactive'])
];

// Financial record validators
const createRecordValidators = [
  body('amount')
    .isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('type')
    .isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('category')
    .trim().notEmpty().withMessage('Category is required').isLength({ max: 100 }),
  body('date')
    .isISO8601().withMessage('Date must be a valid ISO 8601 date (YYYY-MM-DD)'),
  body('description')
    .optional().trim().isLength({ max: 500 }).withMessage('Description too long (max 500 chars)'),
  body('tags')
    .optional().isArray().withMessage('Tags must be an array')
];

const updateRecordValidators = [
  body('amount').optional().isFloat({ min: 0.01 }),
  body('type').optional().isIn(['income', 'expense']),
  body('category').optional().trim().notEmpty().isLength({ max: 100 }),
  body('date').optional().isISO8601(),
  body('description').optional().trim().isLength({ max: 500 }),
  body('tags').optional().isArray()
];

const recordFilterValidators = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be 1-100'),
  query('type').optional().isIn(['income', 'expense']),
  query('start_date').optional().isISO8601().withMessage('start_date must be ISO 8601'),
  query('end_date').optional().isISO8601().withMessage('end_date must be ISO 8601'),
  query('min_amount').optional().isFloat({ min: 0 }),
  query('max_amount').optional().isFloat({ min: 0 }),
  query('sort_by').optional().isIn(['date', 'amount', 'category', 'type', 'created_at']),
  query('sort_order').optional().isIn(['asc', 'desc'])
];

// ID param validator
const idParamValidator = [
  param('id').isUUID().withMessage('Invalid ID format')
];

module.exports = {
  validate,
  loginValidators,
  registerValidators,
  updateUserValidators,
  createRecordValidators,
  updateRecordValidators,
  recordFilterValidators,
  idParamValidator
};
