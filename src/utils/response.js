function successResponse(res, data, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  });
}

function errorResponse(res, message, statusCode = 400, errors = null) {
  const payload = {
    success: false,
    message,
    timestamp: new Date().toISOString()
  };
  if (errors) payload.errors = errors;
  return res.status(statusCode).json(payload);
}

function paginatedResponse(res, data, total, page, limit, message = 'Success') {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1
    },
    timestamp: new Date().toISOString()
  });
}

module.exports = { successResponse, errorResponse, paginatedResponse };
