const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { get, run, all } = require('../models/database');

class UserService {
  getAll({ page = 1, limit = 20, role, status, search }) {
    const offset = (page - 1) * limit;
    let conditions = [];
    let params = [];

    if (role) { conditions.push('role = ?'); params.push(role); }
    if (status) { conditions.push('status = ?'); params.push(status); }
    if (search) {
      conditions.push('(full_name LIKE ? OR email LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = get(`SELECT COUNT(*) as count FROM users ${where}`, params);
    const total = countResult?.count || 0;

    const users = all(
      `SELECT id, email, full_name, role, status, created_at, updated_at, last_login
       FROM users ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return { users, total };
  }

  getById(id) {
    const user = get(
      `SELECT id, email, full_name, role, status, created_at, updated_at, last_login FROM users WHERE id = ?`,
      [id]
    );
    if (!user) throw { status: 404, message: 'User not found' };
    return user;
  }

  update(id, updates, requesterId) {
    const user = get(`SELECT * FROM users WHERE id = ?`, [id]);
    if (!user) throw { status: 404, message: 'User not found' };

    // Prevent self-demotion of admin
    if (id === requesterId && updates.role && updates.role !== 'admin') {
      throw { status: 400, message: 'Admins cannot change their own role' };
    }
    if (id === requesterId && updates.status === 'inactive') {
      throw { status: 400, message: 'Admins cannot deactivate their own account' };
    }

    const fields = [];
    const params = [];

    if (updates.full_name !== undefined) { fields.push('full_name = ?'); params.push(updates.full_name); }
    if (updates.role !== undefined) { fields.push('role = ?'); params.push(updates.role); }
    if (updates.status !== undefined) { fields.push('status = ?'); params.push(updates.status); }

    if (fields.length === 0) throw { status: 400, message: 'No valid fields to update' };

    fields.push("updated_at = datetime('now')");
    params.push(id);

    run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
    return this.getById(id);
  }

  async changePassword(id, currentPassword, newPassword) {
    const user = get(`SELECT * FROM users WHERE id = ?`, [id]);
    if (!user) throw { status: 404, message: 'User not found' };

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) throw { status: 401, message: 'Current password is incorrect' };

    const newHash = await bcrypt.hash(newPassword, 12);
    run(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`, [newHash, id]);
  }

  getActivity(userId) {
    return all(
      `SELECT action, resource, resource_id, details, ip_address, created_at
       FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [userId]
    );
  }
}

module.exports = new UserService();
