/**
 * HarmonyAI Integration Test Script
 * Tests all API endpoints against a running server.
 */

const BASE = 'http://localhost:3000/api';
let token = null;
let userId = null;
let playlistId = null;
let passed = 0;
let failed = 0;

async function request(method, path, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE}${path}`, opts);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ ${name}: ${err.message}`);
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

async function run() {
  console.log('\n  ♫ HarmonyAI Integration Tests\n');

  // Health
  await test('Health check', async () => {
    const { status, data } = await request('GET', '/health');
    assert(status === 200, `Status: ${status}`);
    assert(data.status === 'ok', 'Health not ok');
  });

  // Register
  const testEmail = `test_${Date.now()}@test.com`;
  await test('User registration', async () => {
    const { status, data } = await request('POST', '/register', {
      name: 'Test User', email: testEmail, password: 'test123456',
    });
    assert(status === 201, `Status: ${status}, ${JSON.stringify(data)}`);
    assert(data.token, 'No token returned');
    token = data.token;
    userId = data.user.id;
  });

  // Duplicate registration
  await test('Duplicate registration rejected', async () => {
    const { status } = await request('POST', '/register', {
      name: 'Test User', email: testEmail, password: 'test123456',
    });
    assert(status === 409, `Expected 409, got ${status}`);
  });

  // Login
  await test('User login', async () => {
    const { status, data } = await request('POST', '/login', {
      email: testEmail, password: 'test123456',
    });
    assert(status === 200, `Status: ${status}`);
    assert(data.token, 'No token');
    token = data.token;
  });

  // Profile
  await test('Get profile (GET /me)', async () => {
    const { status, data } = await request('GET', '/me');
    assert(status === 200, `Status: ${status}`);
    assert(data.email === testEmail, 'Email mismatch');
  });

  // Songs listing
  await test('List songs', async () => {
    const { status, data } = await request('GET', '/songs?limit=10');
    assert(status === 200, `Status: ${status}`);
    assert(data.songs.length > 0, 'No songs returned');
  });

  // Search
  await test('Search songs', async () => {
    const { status, data } = await request('GET', '/search?q=Midnight&type=song');
    assert(status === 200, `Status: ${status}`);
    assert(data.songs, 'No songs key');
  });

  // Stream URL
  await test('Get stream URL', async () => {
    const { status, data } = await request('GET', '/songs/1/stream');
    assert(status === 200, `Status: ${status}`);
    assert(data.stream_url, 'No stream_url');
    assert(data.stream_url.includes('.m3u8'), 'Not HLS manifest');
  });

  // Create playlist
  await test('Create playlist', async () => {
    const { status, data } = await request('POST', '/playlists', {
      title: 'Test Playlist', description: 'Integration test', is_public: true,
    });
    assert(status === 201, `Status: ${status}`);
    assert(data.id, 'No playlist id');
    playlistId = data.id;
  });

  // Add song to playlist
  await test('Add song to playlist', async () => {
    const { status } = await request('POST', `/playlists/${playlistId}/songs`, { song_id: 1 });
    assert(status === 201, `Status: ${status}`);
  });

  // Get playlist
  await test('Get playlist with songs', async () => {
    const { status, data } = await request('GET', `/playlists/${playlistId}`);
    assert(status === 200, `Status: ${status}`);
    assert(data.songs.length === 1, `Expected 1 song, got ${data.songs.length}`);
  });

  // Listen event
  await test('Log listen event', async () => {
    const { status, data } = await request('POST', '/listen', { song_id: 1, duration_listened: 120 });
    assert(status === 200, `Status: ${status}`);
    assert(data.logged === true, 'Not logged');
  });

  // Popular
  await test('Get popular songs', async () => {
    const { status, data } = await request('GET', '/popular?limit=5');
    assert(status === 200, `Status: ${status}`);
    assert(data.songs, 'No songs');
  });

  // Recommendations
  await test('Get recommendations', async () => {
    const { status, data } = await request('GET', '/recommendations?count=5');
    assert(status === 200, `Status: ${status}`);
    assert(data.songs, 'No songs');
  });

  // AI playlist
  await test('AI playlist generation', async () => {
    const { status, data } = await request('POST', '/ai/playlist', {
      prompt: 'chill electronic music', count: 5,
    });
    assert(status === 200, `Status: ${status}`);
    assert(data.songs, 'No songs');
    assert(data.songs.length > 0, 'Empty songs');
  });

  // Like song
  await test('Like song', async () => {
    const { status, data } = await request('POST', '/songs/1/like');
    assert(status === 200, `Status: ${status}`);
    assert(typeof data.liked === 'boolean', 'No liked flag');
  });

  // Delete playlist
  await test('Delete playlist', async () => {
    const { status, data } = await request('DELETE', `/playlists/${playlistId}`);
    assert(status === 200, `Status: ${status}`);
    assert(data.deleted === true, 'Not deleted');
  });

  // Unauthorized access
  const oldToken = token;
  token = null;
  await test('Unauthorized access rejected', async () => {
    const { status } = await request('GET', '/me');
    assert(status === 401, `Expected 401, got ${status}`);
  });
  token = oldToken;

  // Summary
  console.log(`\n  Results: ${passed} passed, ${failed} failed, ${passed + failed} total\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
