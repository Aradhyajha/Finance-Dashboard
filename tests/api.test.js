/**
 * Finance Dashboard API - Integration Tests
 * Run with: node tests/api.test.js
 */

const BASE_URL = 'http://localhost:3000/api';

let adminToken = '';
let analystToken = '';
let viewerToken = '';
let createdRecordId = '';
let createdUserId = '';

const colors = {
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`
};

let passed = 0, failed = 0;

async function request(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE_URL}${path}`, opts);
  const data = await res.json();
  return { status: res.status, data };
}

function assert(condition, message) {
  if (condition) {
    console.log(colors.green(`  ✓ ${message}`));
    passed++;
  } else {
    console.log(colors.red(`  ✗ ${message}`));
    failed++;
  }
}

function section(name) {
  console.log(colors.cyan(colors.bold(`\n▶ ${name}`)));
}

async function runTests() {
  console.log(colors.bold('\n════════════════════════════════════════'));
  console.log(colors.bold('  Finance Dashboard API - Test Suite'));
  console.log(colors.bold('════════════════════════════════════════'));

  // ─── Health Check ───────────────────────────────────────
  section('Health Check');
  {
    const { status, data } = await request('GET', '/health');
    assert(status === 200, 'GET /health returns 200');
    assert(data.status === 'ok', 'Health status is ok');
  }

  // ─── Authentication ─────────────────────────────────────
  section('Authentication');
  {
    // Admin login
    let { status, data } = await request('POST', '/auth/login', {
      email: 'admin@finance.com', password: 'Admin@123'
    });
    assert(status === 200, 'Admin login succeeds');
    assert(data.data?.accessToken, 'Admin receives access token');
    adminToken = data.data?.accessToken;

    // Analyst login
    ({ status, data } = await request('POST', '/auth/login', {
      email: 'analyst@finance.com', password: 'Analyst@123'
    }));
    assert(status === 200, 'Analyst login succeeds');
    analystToken = data.data?.accessToken;

    // Viewer login
    ({ status, data } = await request('POST', '/auth/login', {
      email: 'viewer@finance.com', password: 'Viewer@123'
    }));
    assert(status === 200, 'Viewer login succeeds');
    viewerToken = data.data?.accessToken;

    // Wrong password
    ({ status, data } = await request('POST', '/auth/login', {
      email: 'admin@finance.com', password: 'wrongpassword'
    }));
    assert(status === 401, 'Wrong password returns 401');

    // Invalid email
    ({ status, data } = await request('POST', '/auth/login', {
      email: 'not-an-email', password: 'test'
    }));
    assert(status === 422, 'Invalid email format returns 422');

    // No token access
    ({ status, data } = await request('GET', '/auth/me'));
    assert(status === 401, 'Unauthenticated request returns 401');

    // Get profile
    ({ status, data } = await request('GET', '/auth/me', null, adminToken));
    assert(status === 200, 'GET /auth/me returns profile');
    assert(data.data?.role === 'admin', 'Profile has correct role');
  }

  // ─── User Management ────────────────────────────────────
  section('User Management');
  {
    // Admin creates a new user
    let { status, data } = await request('POST', '/auth/register', {
      email: 'newviewer@test.com',
      password: 'TestUser@123',
      full_name: 'Test Viewer',
      role: 'viewer'
    }, adminToken);
    assert(status === 201, 'Admin can register new user');
    assert(data.data?.role === 'viewer', 'New user has viewer role');
    createdUserId = data.data?.id;

    // Non-admin cannot register users
    ({ status, data } = await request('POST', '/auth/register', {
      email: 'another@test.com',
      password: 'Test@1234',
      full_name: 'Another User'
    }, viewerToken));
    assert(status === 403, 'Viewer cannot register users');

    // Admin lists users
    ({ status, data } = await request('GET', '/users', null, adminToken));
    assert(status === 200, 'Admin can list all users');
    assert(data.pagination?.total >= 3, 'At least 3 users exist');

    // Viewer cannot list users
    ({ status, data } = await request('GET', '/users', null, viewerToken));
    assert(status === 403, 'Viewer cannot list users');

    // Admin updates user
    ({ status, data } = await request('PATCH', `/users/${createdUserId}`, {
      role: 'analyst'
    }, adminToken));
    assert(status === 200, 'Admin can update user role');
    assert(data.data?.role === 'analyst', 'Role updated to analyst');

    // Invalid UUID
    ({ status, data } = await request('GET', '/users/not-a-uuid', null, adminToken));
    assert(status === 422, 'Invalid UUID returns 422');
  }

  // ─── Financial Records ───────────────────────────────────
  section('Financial Records - CRUD');
  {
    // Admin creates a record
    let { status, data } = await request('POST', '/records', {
      amount: 5000.00,
      type: 'income',
      category: 'Salary',
      date: '2025-01-15',
      description: 'Monthly salary payment',
      tags: ['salary', 'monthly']
    }, adminToken);
    assert(status === 201, 'Admin can create record');
    assert(data.data?.amount === 5000, 'Record has correct amount');
    assert(Array.isArray(data.data?.tags), 'Tags are returned as array');
    createdRecordId = data.data?.id;

    // Viewer CANNOT create records
    ({ status, data } = await request('POST', '/records', {
      amount: 100, type: 'expense', category: 'Test', date: '2025-01-01'
    }, viewerToken));
    assert(status === 403, 'Viewer cannot create records');

    // Viewer can read records
    ({ status, data } = await request('GET', '/records', null, viewerToken));
    assert(status === 200, 'Viewer can list records');
    assert(data.pagination, 'List response has pagination');

    // Get by ID
    ({ status, data } = await request('GET', `/records/${createdRecordId}`, null, viewerToken));
    assert(status === 200, 'Can get record by ID');
    assert(data.data?.description === 'Monthly salary payment', 'Record description correct');

    // Admin updates record
    ({ status, data } = await request('PATCH', `/records/${createdRecordId}`, {
      amount: 5500.00,
      description: 'Updated salary'
    }, adminToken));
    assert(status === 200, 'Admin can update record');
    assert(data.data?.amount === 5500, 'Amount updated correctly');

    // Viewer CANNOT update records
    ({ status, data } = await request('PATCH', `/records/${createdRecordId}`, {
      amount: 100
    }, viewerToken));
    assert(status === 403, 'Viewer cannot update records');
  }

  // ─── Record Validation ───────────────────────────────────
  section('Financial Records - Validation');
  {
    // Negative amount
    let { status, data } = await request('POST', '/records', {
      amount: -100, type: 'income', category: 'Test', date: '2025-01-01'
    }, adminToken);
    assert(status === 422, 'Negative amount rejected');

    // Invalid type
    ({ status, data } = await request('POST', '/records', {
      amount: 100, type: 'invalid', category: 'Test', date: '2025-01-01'
    }, adminToken));
    assert(status === 422, 'Invalid type rejected');

    // Invalid date
    ({ status, data } = await request('POST', '/records', {
      amount: 100, type: 'income', category: 'Test', date: 'not-a-date'
    }, adminToken));
    assert(status === 422, 'Invalid date rejected');

    // Missing required fields
    ({ status, data } = await request('POST', '/records', {
      amount: 100
    }, adminToken));
    assert(status === 422, 'Missing required fields rejected');
  }

  // ─── Record Filtering ────────────────────────────────────
  section('Financial Records - Filtering');
  {
    let { status, data } = await request('GET', '/records?type=income', null, adminToken);
    assert(status === 200, 'Filter by type=income works');
    const allIncome = data.data?.every(r => r.type === 'income');
    assert(allIncome, 'All returned records are income type');

    ({ status, data } = await request('GET', '/records?sort_by=amount&sort_order=desc', null, adminToken));
    assert(status === 200, 'Sorting by amount desc works');

    ({ status, data } = await request('GET', '/records?start_date=2025-01-01&end_date=2025-12-31', null, adminToken));
    assert(status === 200, 'Date range filter works');

    ({ status, data } = await request('GET', '/records?page=1&limit=5', null, adminToken));
    assert(status === 200, 'Pagination works');
    assert(data.data?.length <= 5, 'Respects limit of 5');
    assert(data.pagination?.page === 1, 'Page 1 returned');

    ({ status, data } = await request('GET', '/records?limit=200', null, adminToken));
    assert(status === 422, 'Limit over 100 rejected');
  }

  // ─── Soft Delete & Restore ───────────────────────────────
  section('Soft Delete & Restore');
  {
    let { status, data } = await request('DELETE', `/records/${createdRecordId}`, null, adminToken);
    assert(status === 200, 'Admin can soft delete record');
    assert(data.data?.deleted === true, 'Deletion confirmed');

    // Deleted record no longer visible
    ({ status, data } = await request('GET', `/records/${createdRecordId}`, null, adminToken));
    assert(status === 404, 'Deleted record not found in normal query');

    // Restore
    ({ status, data } = await request('POST', `/records/${createdRecordId}/restore`, null, adminToken));
    assert(status === 200, 'Admin can restore deleted record');
    assert(data.data?.is_deleted === false, 'Record restored correctly');
  }

  // ─── Dashboard - Viewer Access ───────────────────────────
  section('Dashboard - Viewer Access');
  {
    let { status, data } = await request('GET', '/dashboard/summary', null, viewerToken);
    assert(status === 200, 'Viewer can see dashboard summary');
    assert(typeof data.data?.total_income === 'number', 'Summary has total_income');
    assert(typeof data.data?.net_balance === 'number', 'Summary has net_balance');

    ({ status, data } = await request('GET', '/dashboard/recent-activity', null, viewerToken));
    assert(status === 200, 'Viewer can see recent activity');
    assert(Array.isArray(data.data), 'Recent activity is array');
  }

  // ─── Dashboard - Analyst Access ──────────────────────────
  section('Dashboard - Analyst Access');
  {
    let { status, data } = await request('GET', '/dashboard/categories', null, analystToken);
    assert(status === 200, 'Analyst can see category breakdown');

    ({ status, data } = await request('GET', '/dashboard/trends/monthly?months=6', null, analystToken));
    assert(status === 200, 'Analyst can see monthly trends');
    assert(Array.isArray(data.data), 'Monthly trends is array');

    ({ status, data } = await request('GET', '/dashboard/trends/weekly', null, analystToken));
    assert(status === 200, 'Analyst can see weekly trends');

    ({ status, data } = await request('GET', '/dashboard/top-categories?type=expense', null, analystToken));
    assert(status === 200, 'Analyst can see top categories');

    ({ status, data } = await request('GET', '/dashboard/forecast', null, analystToken));
    assert(status === 200, 'Analyst can see cash flow forecast');
    assert(data.data?.forecast?.length > 0, 'Forecast has data');

    // Viewer CANNOT access analyst routes
    ({ status, data } = await request('GET', '/dashboard/categories', null, viewerToken));
    assert(status === 403, 'Viewer cannot access analyst analytics');
  }

  // ─── Token Refresh ───────────────────────────────────────
  section('Token Management');
  {
    let { status, data } = await request('POST', '/auth/login', {
      email: 'admin@finance.com', password: 'Admin@123'
    });
    const refreshToken = data.data?.refreshToken;
    assert(refreshToken, 'Login returns refresh token');

    ({ status, data } = await request('POST', '/auth/refresh', { refresh_token: refreshToken }));
    assert(status === 200, 'Token refresh succeeds');
    assert(data.data?.accessToken, 'New access token returned');

    // Using old refresh token should fail (rotation)
    ({ status, data } = await request('POST', '/auth/refresh', { refresh_token: refreshToken }));
    assert(status === 401, 'Reusing old refresh token fails (rotation enforced)');
  }

  // ─── Summary ────────────────────────────────────────────
  console.log(colors.bold('\n════════════════════════════════════════'));
  console.log(`  Results: ${colors.green(`${passed} passed`)} | ${failed > 0 ? colors.red(`${failed} failed`) : colors.green('0 failed')}`);
  console.log(colors.bold('════════════════════════════════════════\n'));

  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(colors.red('Test runner crashed:'), err.message);
  process.exit(1);
});
