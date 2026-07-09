const path = require('path');
const fs = require('fs');
const config = require('../config');
const { queryOne } = require('../database/init');
const eventBus = require('../events/eventBus');
const { runStmt } = require('../database/init');

function getStreamUrl(songId) {
  const song = queryOne(
    `SELECT s.id, s.title, s.duration, s.file_url,
            a.name as artist, al.title as album
     FROM songs s
     JOIN artists a ON a.id = s.artist_id
     LEFT JOIN albums al ON al.id = s.album_id
     WHERE s.id = ?`,
    [songId]
  );

  if (!song) return { error: 'Song not found', status: 404 };

  // Check if HLS manifest exists
  const hlsDir = path.join(config.storage.hls, String(songId));
  const manifestPath = path.join(hlsDir, 'playlist.m3u8');

  let streamUrl;
  if (fs.existsSync(manifestPath)) {
    streamUrl = `/hls/${songId}/playlist.m3u8`;
  } else {
    // Generate a demo HLS manifest on the fly
    streamUrl = generateDemoManifest(songId, song.duration);
  }

  return {
    data: {
      id: song.id,
      title: song.title,
      artist: song.artist,
      album: song.album,
      duration: song.duration,
      stream_url: streamUrl,
    },
  };
}

function generateDemoManifest(songId, duration) {
  const hlsDir = path.join(config.storage.hls, String(songId));
  if (!fs.existsSync(hlsDir)) {
    fs.mkdirSync(hlsDir, { recursive: true });
  }

  // Generate a simple HLS manifest for demo purposes
  const segmentDuration = 10;
  const segmentCount = Math.ceil(duration / segmentDuration);

  let manifest = '#EXTM3U\n';
  manifest += '#EXT-X-VERSION:3\n';
  manifest += `#EXT-X-TARGETDURATION:${segmentDuration}\n`;
  manifest += '#EXT-X-MEDIA-SEQUENCE:0\n';

  for (let i = 0; i < segmentCount; i++) {
    const dur = Math.min(segmentDuration, duration - i * segmentDuration);
    manifest += `#EXTINF:${dur.toFixed(3)},\n`;
    manifest += `segment_${i}.ts\n`;
  }
  manifest += '#EXT-X-ENDLIST\n';

  // Write master manifest
  const masterManifest = '#EXTM3U\n' +
    '#EXT-X-STREAM-INF:BANDWIDTH=320000,CODECS="mp4a.40.2"\n' +
    'playlist.m3u8\n';

  fs.writeFileSync(path.join(hlsDir, 'playlist.m3u8'), manifest);
  fs.writeFileSync(path.join(hlsDir, 'master.m3u8'), masterManifest);

  // Generate silent audio segments (tiny valid TS-like files for demo)
  for (let i = 0; i < Math.min(segmentCount, 5); i++) {
    const segPath = path.join(hlsDir, `segment_${i}.ts`);
    if (!fs.existsSync(segPath)) {
      // Write minimal placeholder — real transcoding would use FFmpeg
      fs.writeFileSync(segPath, Buffer.alloc(188, 0x47)); // TS sync byte
    }
  }

  return `/hls/${songId}/playlist.m3u8`;
}

function logListenEvent(userId, songId, durationListened) {
  const song = queryOne('SELECT id FROM songs WHERE id = ?', [songId]);
  if (!song) return { error: 'Song not found', status: 404 };

  runStmt(
    'INSERT INTO listen_events (user_id, song_id, duration_listened) VALUES (?, ?, ?)',
    [userId, songId, durationListened]
  );

  eventBus.publish('listen_event', { userId, songId, durationListened });

  return { data: { logged: true } };
}

module.exports = { getStreamUrl, logListenEvent };
