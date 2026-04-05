const { v4: uuidv4 } = require('uuid');
const { get, run, all } = require('../models/database');

const VALID_CATEGORIES = {
  income: ['Salary', 'Freelance', 'Investment Returns', 'Rental Income', 'Bonus', 'Grant', 'Other Income'],
  expense: ['Rent', 'Utilities', 'Groceries', 'Travel', 'Software', 'Marketing', 'Equipment', 'Insurance', 'Salaries', 'Other Expense']
};

class RecordService {
  getAll({
    page = 1, limit = 20,
    type, category, start_date, end_date,
    min_amount, max_amount,
    search,
    sort_by = 'date', sort_order = 'desc',
    include_deleted = false
  }) {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (!include_deleted) { conditions.push('is_deleted = 0'); }

    if (type) { conditions.push('type = ?'); params.push(type); }
    if (category) { conditions.push('category = ?'); params.push(category); }
    if (start_date) { conditions.push('date >= ?'); params.push(start_date); }
    if (end_date) { conditions.push('date <= ?'); params.push(end_date); }
    if (min_amount !== undefined) { conditions.push('amount >= ?'); params.push(parseFloat(min_amount)); }
    if (max_amount !== undefined) { conditions.push('amount <= ?'); params.push(parseFloat(max_amount)); }
    if (search) {
      conditions.push('(description LIKE ? OR category LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const validSortBy = ['date', 'amount', 'category', 'type', 'created_at'].includes(sort_by) ? sort_by : 'date';
    const validOrder = sort_order === 'asc' ? 'ASC' : 'DESC';
    const orderBy = `ORDER BY r.${validSortBy} ${validOrder}`;

    const countResult = get(`SELECT COUNT(*) as count FROM financial_records r ${where}`, params);
    const total = countResult?.count || 0;

    const records = all(
      `SELECT r.*, u.full_name as created_by_name
       FROM financial_records r
       LEFT JOIN users u ON r.created_by = u.id
       ${where} ${orderBy} LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    return { records: records.map(this._formatRecord), total };
  }

  getById(id) {
    const record = get(
      `SELECT r.*, u.full_name as created_by_name
       FROM financial_records r
       LEFT JOIN users u ON r.created_by = u.id
       WHERE r.id = ? AND r.is_deleted = 0`,
      [id]
    );
    if (!record) throw { status: 404, message: 'Financial record not found' };
    return this._formatRecord(record);
  }

  create(data, userId) {
    const { amount, type, category, date, description, tags = [] } = data;

    const id = uuidv4();
    run(
      `INSERT INTO financial_records (id, amount, type, category, date, description, tags, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, parseFloat(amount), type, category, date, description || null, JSON.stringify(tags), userId]
    );
    return this.getById(id);
  }

  update(id, data, userId) {
    const record = get(`SELECT * FROM financial_records WHERE id = ? AND is_deleted = 0`, [id]);
    if (!record) throw { status: 404, message: 'Financial record not found' };

    const fields = [];
    const params = [];

    if (data.amount !== undefined) { fields.push('amount = ?'); params.push(parseFloat(data.amount)); }
    if (data.type !== undefined) { fields.push('type = ?'); params.push(data.type); }
    if (data.category !== undefined) { fields.push('category = ?'); params.push(data.category); }
    if (data.date !== undefined) { fields.push('date = ?'); params.push(data.date); }
    if (data.description !== undefined) { fields.push('description = ?'); params.push(data.description); }
    if (data.tags !== undefined) { fields.push('tags = ?'); params.push(JSON.stringify(data.tags)); }

    if (fields.length === 0) throw { status: 400, message: 'No valid fields to update' };

    fields.push("updated_at = datetime('now')");
    params.push(id);

    run(`UPDATE financial_records SET ${fields.join(', ')} WHERE id = ?`, params);
    return this.getById(id);
  }

  softDelete(id, userId) {
    const record = get(`SELECT * FROM financial_records WHERE id = ? AND is_deleted = 0`, [id]);
    if (!record) throw { status: 404, message: 'Financial record not found' };

    run(
      `UPDATE financial_records SET is_deleted = 1, deleted_at = datetime('now'), deleted_by = ? WHERE id = ?`,
      [userId, id]
    );
    return { id, deleted: true };
  }

  restore(id) {
    const record = get(`SELECT * FROM financial_records WHERE id = ? AND is_deleted = 1`, [id]);
    if (!record) throw { status: 404, message: 'Deleted record not found' };

    run(`UPDATE financial_records SET is_deleted = 0, deleted_at = NULL, deleted_by = NULL WHERE id = ?`, [id]);
    return this.getById(id);
  }

  getCategories() {
    return VALID_CATEGORIES;
  }

  _formatRecord(r) {
    return {
      ...r,
      amount: parseFloat(r.amount),
      tags: (() => { try { return JSON.parse(r.tags || '[]'); } catch { return []; } })(),
      is_deleted: Boolean(r.is_deleted)
    };
  }
}

module.exports = new RecordService();
