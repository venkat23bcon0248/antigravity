const bcrypt = require('bcryptjs');
const path = require('path');

// Set up env for standalone execution
require('dotenv').config({ path: path.join(__dirname, '../../../.env') });

const { initDb, getDb, saveDb, closeDb, runStmt, queryAll } = require('./init');

const GENRES = ['Pop', 'Rock', 'Hip Hop', 'Electronic', 'Jazz', 'Classical', 'R&B', 'Indie', 'Folk', 'Metal'];
const MOODS = ['Energetic', 'Chill', 'Melancholic', 'Uplifting', 'Dark', 'Romantic', 'Aggressive', 'Peaceful'];

const ARTISTS = [
  { name: 'Aurora Waves', bio: 'Electronic ambient producer from Reykjavik' },
  { name: 'The Midnight Collective', bio: 'Indie rock ensemble from Portland' },
  { name: 'Nova Chen', bio: 'Pop vocalist and songwriter from Toronto' },
  { name: 'Rust & Gold', bio: 'Folk duo from Nashville' },
  { name: 'DJ Nexus', bio: 'Electronic dance music producer from Berlin' },
  { name: 'Blue Atlas', bio: 'Jazz fusion quartet from New Orleans' },
  { name: 'Silent Storm', bio: 'Post-rock band from Glasgow' },
  { name: 'Maya Rivers', bio: 'R&B singer from Atlanta' },
  { name: 'The Iron Wolves', bio: 'Heavy metal band from Stockholm' },
  { name: 'Cascade', bio: 'Classical crossover ensemble from Vienna' },
];

const ALBUMS_PER_ARTIST = [
  [{ title: 'Neon Horizons', date: '2023-03-15' }, { title: 'Digital Dreams', date: '2024-01-20' }],
  [{ title: 'City Lights', date: '2022-07-10' }, { title: 'Echoes in the Dark', date: '2024-05-01' }],
  [{ title: 'Stardust', date: '2023-09-22' }, { title: 'Velvet Sky', date: '2024-08-12' }],
  [{ title: 'Wildflower Roads', date: '2022-11-05' }, { title: 'Golden Hour', date: '2023-06-30' }],
  [{ title: 'Bass Cathedral', date: '2023-04-18' }, { title: 'Pulse', date: '2024-02-14' }],
  [{ title: 'Sapphire Sessions', date: '2022-08-25' }, { title: 'Midnight Blue', date: '2024-03-07' }],
  [{ title: 'The Vast Nothing', date: '2023-01-12' }, { title: 'Signal Fires', date: '2024-06-21' }],
  [{ title: 'Silk & Smoke', date: '2023-05-19' }, { title: 'After Midnight', date: '2024-04-10' }],
  [{ title: 'Forge', date: '2022-12-01' }, { title: 'Thunderborn', date: '2024-07-15' }],
  [{ title: 'Awakening', date: '2023-02-28' }, { title: 'Celestial', date: '2024-09-01' }],
];

const SONG_TITLES = [
  'Sunrise Protocol', 'Midnight Run', 'Crystal Caves', 'Ember Glow', 'Phantom Frequencies',
  'Ocean Drive', 'Starfall', 'Neon Pulse', 'Wildfire', 'Shadow Dance',
  'Electric Skies', 'Lunar Tide', 'Desert Wind', 'Frostbite', 'Velvet Thunder',
  'Cascade Falls', 'Iron Heart', 'Silver Lining', 'Storm Chaser', 'Golden Gate',
  'Twilight Zone', 'Northern Lights', 'Deep Blue', 'Red Horizon', 'Static Dreams',
  'Echo Chamber', 'Fire Walk', 'Gravity Well', 'Ice Crown', 'Jupiter Rising',
  'Kaleidoscope', 'Lost Signal', 'Mercury Rain', 'Nova Burst', 'Obsidian',
  'Parallel Lines', 'Quantum Leap', 'Rogue Wave', 'Supernova', 'Tidal Force',
  'Ultraviolet', 'Vortex', 'Wavelength', 'Xenon Flash', 'Zero Gravity',
  'Amber Light', 'Binary Code', 'Cobalt Sky', 'Diamond Dust', 'Eclipse',
];

async function seed() {
  await initDb();
  const db = getDb();
  console.log('[SEED] Starting database seeding...');

  db.run('DELETE FROM listen_events');
  db.run('DELETE FROM user_likes');
  db.run('DELETE FROM playlist_songs');
  db.run('DELETE FROM playlists');
  db.run('DELETE FROM songs');
  db.run('DELETE FROM albums');
  db.run('DELETE FROM artists');
  db.run('DELETE FROM user_follows');
  db.run('DELETE FROM users');

  // Users
  const hash = bcrypt.hashSync('password123', 10);
  const userIds = [];
  const demoUsers = [
    { name: 'Alex Demo', email: 'alex@demo.com' },
    { name: 'Jordan Test', email: 'jordan@demo.com' },
    { name: 'Sam Music', email: 'sam@demo.com' },
    { name: 'Taylor Stream', email: 'taylor@demo.com' },
    { name: 'Casey Beats', email: 'casey@demo.com' },
  ];
  for (const u of demoUsers) {
    const r = runStmt('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [u.name, u.email, hash]);
    userIds.push(r.lastInsertRowid);
  }
  console.log(`[SEED] Created ${userIds.length} users (password: password123)`);

  // Artists
  const artistIds = [];
  for (const a of ARTISTS) {
    const r = runStmt('INSERT INTO artists (name, bio) VALUES (?, ?)', [a.name, a.bio]);
    artistIds.push(r.lastInsertRowid);
  }
  console.log(`[SEED] Created ${artistIds.length} artists`);

  // Albums
  const albumIds = [];
  for (let i = 0; i < ARTISTS.length; i++) {
    for (const album of ALBUMS_PER_ARTIST[i]) {
      const r = runStmt('INSERT INTO albums (title, artist_id, release_date) VALUES (?, ?, ?)', [album.title, artistIds[i], album.date]);
      albumIds.push({ id: r.lastInsertRowid, artistIdx: i });
    }
  }
  console.log(`[SEED] Created ${albumIds.length} albums`);

  // Songs (50)
  const songIds = [];
  for (let i = 0; i < SONG_TITLES.length; i++) {
    const albumEntry = albumIds[i % albumIds.length];
    const artistId = artistIds[albumEntry.artistIdx];
    const genre = GENRES[i % GENRES.length];
    const mood = MOODS[i % MOODS.length];
    const duration = 150 + Math.floor(Math.random() * 180);
    const tempo = 70 + Math.floor(Math.random() * 100);
    const energy = Math.round((0.2 + Math.random() * 0.8) * 100) / 100;
    const fileUrl = `/api/songs/${i + 1}/stream`;

    const r = runStmt(
      'INSERT INTO songs (title, artist_id, album_id, genre, duration, file_url, mood, tempo, energy) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [SONG_TITLES[i], artistId, albumEntry.id, genre, duration, fileUrl, mood, tempo, energy]
    );
    songIds.push(r.lastInsertRowid);
  }
  console.log(`[SEED] Created ${songIds.length} songs`);

  // Playlists
  const playlists = [
    { userId: userIds[0], title: 'Morning Energy', desc: 'Wake up with these bangers', pub: 1 },
    { userId: userIds[0], title: 'Late Night Vibes', desc: 'Chill tracks for the evening', pub: 1 },
    { userId: userIds[1], title: 'Workout Mix', desc: 'High energy workout tracks', pub: 1 },
    { userId: userIds[2], title: 'Study Focus', desc: 'Ambient sounds for concentration', pub: 0 },
    { userId: userIds[3], title: 'Road Trip', desc: 'Songs for the open road', pub: 1 },
  ];

  for (const pl of playlists) {
    const r = runStmt('INSERT INTO playlists (owner_user_id, title, description, is_public) VALUES (?, ?, ?, ?)',
      [pl.userId, pl.title, pl.desc, pl.pub]);
    const plId = r.lastInsertRowid;
    const trackCount = 5 + Math.floor(Math.random() * 8);
    const shuffled = [...songIds].sort(() => Math.random() - 0.5);
    for (let j = 0; j < trackCount && j < shuffled.length; j++) {
      runStmt('INSERT INTO playlist_songs (playlist_id, song_id, order_index) VALUES (?, ?, ?)', [plId, shuffled[j], j]);
    }
  }
  console.log(`[SEED] Created ${playlists.length} playlists`);

  // Listen events (500 random)
  const now = Date.now();
  for (let i = 0; i < 500; i++) {
    const userId = userIds[Math.floor(Math.random() * userIds.length)];
    const songId = songIds[Math.floor(Math.random() * songIds.length)];
    const daysAgo = Math.floor(Math.random() * 90);
    const ts = new Date(now - daysAgo * 86400000).toISOString();
    const listened = 30 + Math.floor(Math.random() * 250);
    runStmt('INSERT INTO listen_events (user_id, song_id, timestamp, duration_listened) VALUES (?, ?, ?, ?)',
      [userId, songId, ts, listened]);
  }
  console.log('[SEED] Created 500 listen events');

  // User likes
  for (const userId of userIds) {
    const likeCount = 5 + Math.floor(Math.random() * 15);
    const shuffled = [...songIds].sort(() => Math.random() - 0.5);
    for (let j = 0; j < likeCount; j++) {
      runStmt('INSERT OR IGNORE INTO user_likes (user_id, song_id) VALUES (?, ?)', [userId, shuffled[j]]);
    }
  }
  console.log('[SEED] Created user likes');

  // Follows
  for (const userId of userIds) {
    const others = userIds.filter(id => id !== userId);
    const followCount = 1 + Math.floor(Math.random() * others.length);
    for (let j = 0; j < followCount; j++) {
      runStmt('INSERT OR IGNORE INTO user_follows (user_id, follows_user_id) VALUES (?, ?)', [userId, others[j]]);
    }
  }
  console.log('[SEED] Created user follows');

  saveDb();
  console.log('[SEED] Seeding complete!');
}

if (require.main === module) {
  seed().then(() => closeDb()).catch(err => { console.error('[SEED] Error:', err); process.exit(1); });
}

module.exports = { seed };
