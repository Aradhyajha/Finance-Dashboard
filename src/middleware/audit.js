const { v4: uuidv4 } = require('uuid');
const { run } = require('../models/database');

function auditLog(action, resource) {
  return (req, res, next) => {
    // Store original json method to intercept response
    const originalJson = res.json.bind(res);
    res.json = function (body) {
      if (body && body.success !== false) {
        try {
          run(
            `INSERT INTO audit_logs (id, user_id, action, resource, resource_id, details, ip_address)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              uuidv4(),
              req.user?.id || null,
              action,
              resource,
              req.params?.id || (body.data?.id) || null,
              JSON.stringify({ method: req.method, path: req.path, query: req.query }),
              req.ip
            ]
          );
        } catch (_) {} // Don't fail request on audit error
      }
      return originalJson(body);
    };
    next();
  };
}

module.exports = { auditLog };
