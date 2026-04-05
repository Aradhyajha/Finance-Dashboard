const { get, all } = require('../models/database');

class DashboardService {
  getSummary({ start_date, end_date } = {}) {
    const dateFilter = this._buildDateFilter(start_date, end_date);
    const params = this._buildDateParams(start_date, end_date);

    const income = get(
      `SELECT COALESCE(SUM(amount), 0) as total FROM financial_records
       WHERE type = 'income' AND is_deleted = 0 ${dateFilter}`,
      params
    );

    const expense = get(
      `SELECT COALESCE(SUM(amount), 0) as total FROM financial_records
       WHERE type = 'expense' AND is_deleted = 0 ${dateFilter}`,
      params
    );

    const recordCount = get(
      `SELECT COUNT(*) as count FROM financial_records WHERE is_deleted = 0 ${dateFilter}`,
      params
    );

    const totalIncome = parseFloat(income.total);
    const totalExpense = parseFloat(expense.total);

    return {
      total_income: totalIncome,
      total_expenses: totalExpense,
      net_balance: totalIncome - totalExpense,
      total_records: recordCount?.count || 0,
      savings_rate: totalIncome > 0 ? (((totalIncome - totalExpense) / totalIncome) * 100).toFixed(2) : 0,
      period: { start_date: start_date || 'all time', end_date: end_date || 'present' }
    };
  }

  getCategoryBreakdown({ type, start_date, end_date } = {}) {
    const conditions = ['is_deleted = 0'];
    const params = [];

    if (type) { conditions.push('type = ?'); params.push(type); }
    if (start_date) { conditions.push('date >= ?'); params.push(start_date); }
    if (end_date) { conditions.push('date <= ?'); params.push(end_date); }

    const where = `WHERE ${conditions.join(' AND ')}`;

    const rows = all(
      `SELECT category, type,
              COUNT(*) as count,
              SUM(amount) as total,
              AVG(amount) as average,
              MIN(amount) as min_amount,
              MAX(amount) as max_amount
       FROM financial_records ${where}
       GROUP BY category, type
       ORDER BY total DESC`,
      params
    );

    return rows.map(r => ({
      ...r,
      total: parseFloat(r.total?.toFixed(2) || 0),
      average: parseFloat(r.average?.toFixed(2) || 0),
      min_amount: parseFloat(r.min_amount || 0),
      max_amount: parseFloat(r.max_amount || 0)
    }));
  }

  getMonthlyTrends({ months = 12 } = {}) {
    const rows = all(
      `SELECT
         strftime('%Y-%m', date) as month,
         type,
         COUNT(*) as count,
         SUM(amount) as total
       FROM financial_records
       WHERE is_deleted = 0
         AND date >= date('now', ?)
       GROUP BY month, type
       ORDER BY month ASC`,
      [`-${months} months`]
    );

    // Build a structured monthly view
    const monthMap = {};
    rows.forEach(r => {
      if (!monthMap[r.month]) {
        monthMap[r.month] = { month: r.month, income: 0, expense: 0, income_count: 0, expense_count: 0 };
      }
      if (r.type === 'income') {
        monthMap[r.month].income = parseFloat(r.total?.toFixed(2) || 0);
        monthMap[r.month].income_count = r.count;
      } else {
        monthMap[r.month].expense = parseFloat(r.total?.toFixed(2) || 0);
        monthMap[r.month].expense_count = r.count;
      }
    });

    return Object.values(monthMap).map(m => ({
      ...m,
      net: parseFloat((m.income - m.expense).toFixed(2))
    }));
  }

  getWeeklyTrends({ weeks = 8 } = {}) {
    const rows = all(
      `SELECT
         strftime('%Y-W%W', date) as week,
         type,
         COUNT(*) as count,
         SUM(amount) as total
       FROM financial_records
       WHERE is_deleted = 0
         AND date >= date('now', ?)
       GROUP BY week, type
       ORDER BY week ASC`,
      [`-${weeks} weeks`]
    );

    const weekMap = {};
    rows.forEach(r => {
      if (!weekMap[r.week]) {
        weekMap[r.week] = { week: r.week, income: 0, expense: 0 };
      }
      weekMap[r.week][r.type] = parseFloat(r.total?.toFixed(2) || 0);
    });

    return Object.values(weekMap).map(w => ({
      ...w,
      net: parseFloat((w.income - w.expense).toFixed(2))
    }));
  }

  getRecentActivity({ limit = 10, type } = {}) {
    const conditions = ['r.is_deleted = 0'];
    const params = [];

    if (type) { conditions.push('r.type = ?'); params.push(type); }

    const where = `WHERE ${conditions.join(' AND ')}`;
    params.push(parseInt(limit));

    return all(
      `SELECT r.id, r.amount, r.type, r.category, r.date, r.description, r.created_at,
              u.full_name as created_by_name
       FROM financial_records r
       LEFT JOIN users u ON r.created_by = u.id
       ${where}
       ORDER BY r.created_at DESC LIMIT ?`,
      params
    ).map(r => ({ ...r, amount: parseFloat(r.amount) }));
  }

  getTopCategories({ type = 'expense', limit = 5, start_date, end_date } = {}) {
    const conditions = ['is_deleted = 0', 'type = ?'];
    const params = [type];

    if (start_date) { conditions.push('date >= ?'); params.push(start_date); }
    if (end_date) { conditions.push('date <= ?'); params.push(end_date); }

    params.push(parseInt(limit));
    const where = `WHERE ${conditions.join(' AND ')}`;

    const rows = all(
      `SELECT category, COUNT(*) as count, SUM(amount) as total, AVG(amount) as average
       FROM financial_records ${where}
       GROUP BY category ORDER BY total DESC LIMIT ?`,
      params
    );

    const totalResult = get(`SELECT SUM(amount) as grand_total FROM financial_records WHERE is_deleted = 0 AND type = ?`, [type]);
    const grandTotal = parseFloat(totalResult?.grand_total || 1);

    return rows.map(r => ({
      category: r.category,
      count: r.count,
      total: parseFloat(r.total?.toFixed(2) || 0),
      average: parseFloat(r.average?.toFixed(2) || 0),
      percentage: parseFloat(((r.total / grandTotal) * 100).toFixed(2))
    }));
  }

  getCashFlowForecast({ months = 3 } = {}) {
    // Simple moving average based forecast using last 6 months
    const historicalMonths = all(
      `SELECT strftime('%Y-%m', date) as month, type, SUM(amount) as total
       FROM financial_records
       WHERE is_deleted = 0 AND date >= date('now', '-6 months')
       GROUP BY month, type
       ORDER BY month ASC`
    );

    const incomeData = historicalMonths.filter(r => r.type === 'income').map(r => parseFloat(r.total));
    const expenseData = historicalMonths.filter(r => r.type === 'expense').map(r => parseFloat(r.total));

    const avgIncome = incomeData.length ? incomeData.reduce((a, b) => a + b, 0) / incomeData.length : 0;
    const avgExpense = expenseData.length ? expenseData.reduce((a, b) => a + b, 0) / expenseData.length : 0;

    const forecast = [];
    for (let i = 1; i <= months; i++) {
      const forecastDate = new Date();
      forecastDate.setMonth(forecastDate.getMonth() + i);
      forecast.push({
        month: forecastDate.toISOString().substring(0, 7),
        projected_income: parseFloat(avgIncome.toFixed(2)),
        projected_expense: parseFloat(avgExpense.toFixed(2)),
        projected_net: parseFloat((avgIncome - avgExpense).toFixed(2)),
        is_forecast: true
      });
    }

    return { based_on_months: historicalMonths.length / 2, forecast };
  }

  _buildDateFilter(start_date, end_date) {
    const parts = [];
    if (start_date) parts.push('AND date >= ?');
    if (end_date) parts.push('AND date <= ?');
    return parts.join(' ');
  }

  _buildDateParams(start_date, end_date) {
    const params = [];
    if (start_date) params.push(start_date);
    if (end_date) params.push(end_date);
    return params;
  }
}

module.exports = new DashboardService();
