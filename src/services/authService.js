const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { get, run, all } = require('../models/database');
const { generateTokenPair, verifyRefreshToken } = require('../utils/jwt');

class AuthService {
  async login(email, password, ipAddress) {
    const user = get(
      `SELECT id, email, password_hash, full_name, role, status FROM users WHERE email = ?`,
      [email]
    );

    if (!user) {
      // Constant time comparison even on failure to prevent timing attacks
      await bcrypt.compare(password, '$2a$12$invalidhashtopreventtimingattack00000000000000000000000');
      throw { status: 401, message: 'Invalid email or password' };
    }

    if (user.status === 'inactive') {
      throw { status: 403, message: 'Account is deactivated. Contact an administrator.' };
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) throw { status: 401, message: 'Invalid email or password' };

    // Update last login
    run(`UPDATE users SET last_login = datetime('now') WHERE id = ?`, [user.id]);

    const { accessToken, refreshToken } = generateTokenPair(user);

    // Store refresh token
    const refreshId = uuidv4();
    run(
      `INSERT INTO refresh_tokens (id, user_id, token, expires_at) VALUES (?, ?, ?, datetime('now', '+7 days'))`,
      [refreshId, user.id, refreshToken]
    );

    return {
      user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role },
      accessToken,
      refreshToken
    };
  }

  async register(data) {
    const { email, password, full_name, role = 'viewer' } = data;

    const existing = get(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existing) throw { status: 409, message: 'Email already registered' };

    const password_hash = await bcrypt.hash(password, 12);
    const id = uuidv4();

    run(
      `INSERT INTO users (id, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)`,
      [id, email, password_hash, full_name, role]
    );

    const user = get(`SELECT id, email, full_name, role, status, created_at FROM users WHERE id = ?`, [id]);
    return user;
  }

  async refreshTokens(token) {
    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch (_) {
      throw { status: 401, message: 'Invalid or expired refresh token' };
    }

    const stored = get(`SELECT * FROM refresh_tokens WHERE token = ? AND user_id = ?`, [token, decoded.id]);
    if (!stored) throw { status: 401, message: 'Refresh token not found or already used' };

    // Delete old token (rotation)
    run(`DELETE FROM refresh_tokens WHERE id = ?`, [stored.id]);

    const user = get(`SELECT id, email, full_name, role, status FROM users WHERE id = ?`, [decoded.id]);
    if (!user || user.status === 'inactive') {
      throw { status: 401, message: 'User not found or inactive' };
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokenPair(user);
    run(
      `INSERT INTO refresh_tokens (id, user_id, token, expires_at) VALUES (?, ?, ?, datetime('now', '+7 days'))`,
      [uuidv4(), user.id, newRefreshToken]
    );

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(token) {
    if (token) {
      run(`DELETE FROM refresh_tokens WHERE token = ?`, [token]);
    }
  }
}

module.exports = new AuthService();
