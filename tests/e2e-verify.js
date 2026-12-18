const assert = require('node:assert');
const app = require('../server/index');

async function runTests() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  async function req(path, options = {}, token = null) {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  try {
    console.log('1. Testing Health Endpoint...');
    const health = await req('/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.status, 'ok');

    console.log('2. Testing User Registration & Login...');
    const uniqueEmail = `testuser_${Date.now()}@example.com`;
    const reg = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: 'Test Organizer',
        email: uniqueEmail,
        phone: '+91 99988 77766',
        organization: 'Civic Testers',
        password: 'Password123'
      })
    });
    assert.strictEqual(reg.status, 201);
    assert.ok(reg.data.token);
    const userToken = reg.data.token;

    const loginUser = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: uniqueEmail, password: 'Password123', portal: 'user' })
    });
    assert.strictEqual(loginUser.status, 200);

    console.log('3. Testing Role Guard & Admin Login...');
    const userAsAdmin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: uniqueEmail, password: 'Password123', portal: 'admin' })
    });
    assert.strictEqual(userAsAdmin.status, 403);

    const adminLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@123', portal: 'admin' })
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    console.log('4. Testing Hall Search & Details...');
    const hallsSearch = await req('/halls?search=Auditorium&availability=Available');
    assert.strictEqual(hallsSearch.status, 200);
    assert.ok(hallsSearch.data.halls.length >= 1);
    const hall = hallsSearch.data.halls[0];

    const hallDetail = await req(`/halls/${hall.id}`);
    assert.strictEqual(hallDetail.status, 200);
    assert.strictEqual(hallDetail.data.hall.id, hall.id);

    console.log('5. Testing Form Validation on Booking Submission...');
    const invalidGuests = await req('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        hall_id: hall.id,
        event_title: 'Too Many Guests',
        event_purpose: 'Community Meeting',
        event_date: '2026-12-28',
        start_time: '10:00',
        end_time: '12:00',
        expected_guests: hall.capacity + 50
      })
    }, userToken);
    assert.strictEqual(invalidGuests.status, 400);

    const invalidTime = await req('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        hall_id: hall.id,
        event_title: 'Invalid Time',
        event_purpose: 'Community Meeting',
        event_date: '2026-12-28',
        start_time: '14:00',
        end_time: '12:00',
        expected_guests: 50
      })
    }, userToken);
    assert.strictEqual(invalidTime.status, 400);

    console.log('6. Testing Booking Submission & Overlapping Approved Prevention...');
    const testDate = '2026-12-29';
    const b1 = await req('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        hall_id: hall.id,
        event_title: 'First Event',
        event_purpose: 'Community Meeting',
        event_date: testDate,
        start_time: '10:00',
        end_time: '13:00',
        expected_guests: 80
      })
    }, userToken);
    assert.strictEqual(b1.status, 201);
    assert.strictEqual(b1.data.booking.status, 'Pending');

    const b2 = await req('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        hall_id: hall.id,
        event_title: 'Overlapping Second Event',
        event_purpose: 'Workshop / Training',
        event_date: testDate,
        start_time: '12:00',
        end_time: '15:00',
        expected_guests: 60
      })
    }, userToken);
    assert.strictEqual(b2.status, 201);

    // Admin approves b1
    const approveB1 = await req(`/bookings/${b1.data.booking.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Approved', admin_notes: 'Confirmed for morning slot' })
    }, adminToken);
    assert.strictEqual(approveB1.status, 200);
    assert.strictEqual(approveB1.data.booking.status, 'Approved');

    // Admin tries to approve overlapping b2 -> MUST FAIL with 409 Conflict!
    const approveB2 = await req(`/bookings/${b2.data.booking.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Approved', admin_notes: 'Should fail overlap' })
    }, adminToken);
    assert.strictEqual(approveB2.status, 409);

    // User tries to submit a new booking overlapping b1 -> MUST FAIL with 409 Conflict!
    const b3 = await req('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        hall_id: hall.id,
        event_title: 'Blocked Overlap',
        event_purpose: 'Community Meeting',
        event_date: testDate,
        start_time: '11:00',
        end_time: '12:30',
        expected_guests: 40
      })
    }, userToken);
    assert.strictEqual(b3.status, 409);

    // Admin rejects b2
    const rejectB2 = await req(`/bookings/${b2.data.booking.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Rejected', admin_notes: 'Slot already allocated' })
    }, adminToken);
    assert.strictEqual(rejectB2.status, 200);
    assert.strictEqual(rejectB2.data.booking.status, 'Rejected');

    console.log('7. Testing User Cancellation & Admin Reports...');
    const cancelB1 = await req(`/bookings/${b1.data.booking.id}/cancel`, {
      method: 'PATCH'
    }, userToken);
    assert.strictEqual(cancelB1.status, 200);

    const reports = await req('/bookings/reports', {}, adminToken);
    assert.strictEqual(reports.status, 200);
    assert.ok(reports.data.summary.totalRecords >= 8);

    const usersList = await req('/users', {}, adminToken);
    assert.strictEqual(usersList.status, 200);
    assert.ok(usersList.data.users.some((u) => u.email === uniqueEmail));

    console.log('8. Testing Multi-Manager Registration, Approval & Strict RBAC...');
    const mgrEmail = `mgr_${Date.now()}@example.com`;
    const mgrRegRes = await fetch(`${baseUrl}/auth/manager/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Test Manager B',
        email: mgrEmail,
        phone: '+91 99001 12233',
        password: 'Password123',
        hall_name: 'Manager B Civic Hall',
        hall_address: '45 MG Road',
        hall_location: 'Gubbi',
        hall_description: 'Spacious community venue',
        hall_capacity: 250,
        daily_rate: 16000
      })
    });
    assert.strictEqual(mgrRegRes.status, 201);

    // Pending manager must be blocked from login
    const pendingLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: mgrEmail, password: 'Password123', portal: 'manager' })
    });
    assert.strictEqual(pendingLogin.status, 403);

    // Admin approves Manager B
    const allUsers = await req('/users?role=manager', {}, adminToken);
    const mgrB = allUsers.data.users.find((u) => u.email === mgrEmail);
    assert.ok(mgrB);
    const approveMgr = await req(`/users/${mgrB.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ account_status: 'Active' })
    }, adminToken);
    assert.strictEqual(approveMgr.status, 200);

    // Approved Manager B logs in
    const mgrBLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: mgrEmail, password: 'Password123', portal: 'manager' })
    });
    assert.strictEqual(mgrBLogin.status, 200);
    const mgrBToken = mgrBLogin.data.token;

    // Manager A (demo manager) tries to edit Manager B's hall -> MUST FAIL with 403!
    const mgrALogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'manager@civicspace.org', password: 'Manager@123', portal: 'manager' })
    });
    assert.strictEqual(mgrALogin.status, 200);
    const mgrAToken = mgrALogin.data.token;

    const mgrBHalls = await req('/halls/manager/mine', {}, mgrBToken);
    assert.strictEqual(mgrBHalls.status, 200);
    assert.strictEqual(mgrBHalls.data.halls.length, 1);
    const mgrBHallId = mgrBHalls.data.halls[0].id;

    const crossEdit = await req(`/halls/${mgrBHallId}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ availability_status: 'Unavailable' })
    }, mgrAToken);
    assert.strictEqual(crossEdit.status, 403);

    // Customer submits enquiry -> Manager B replies
    const enqRes = await req('/enquiries', {
      method: 'POST',
      body: JSON.stringify({
        hall_id: mgrBHallId,
        customer_name: 'Ramesh',
        customer_email: 'ramesh@example.com',
        subject: 'Parking Availability',
        message: 'Is valet parking included?'
      })
    });
    assert.strictEqual(enqRes.status, 201);

    const mgrBEnq = await req('/enquiries', {}, mgrBToken);
    assert.strictEqual(mgrBEnq.status, 200);
    assert.ok(mgrBEnq.data.enquiries.some((e) => e.id === enqRes.data.enquiry.id));

    console.log('ALL E2E API & DATABASE TESTS PASSED!');
  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
