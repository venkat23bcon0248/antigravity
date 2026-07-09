const { execSync, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const config = require('../config');

/**
 * Audio Transcoding Pipeline
 * Uses FFmpeg to encode source tracks into multiple bitrates for HLS streaming.
 * Gracefully degrades if FFmpeg is not installed.
 */

const BITRATES = [
  { label: '64k', bitrate: '64k', bandwidth: 64000 },
  { label: '128k', bitrate: '128k', bandwidth: 128000 },
  { label: '256k', bitrate: '256k', bandwidth: 256000 },
  { label: '320k', bitrate: '320k', bandwidth: 320000 },
];

function checkFfmpeg() {
  try {
    execSync('ffmpeg -version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function transcodeToHls(sourceFile, songId, callback) {
  const hasFfmpeg = checkFfmpeg();
  const outputDir = path.join(config.storage.hls, String(songId));

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  if (!hasFfmpeg) {
    console.log('[TRANSCODER] FFmpeg not found, generating demo manifests only');
    generateDemoHls(outputDir, songId);
    if (callback) callback(null, outputDir);
    return;
  }

  // Multi-bitrate HLS encoding
  const masterPlaylist = ['#EXTM3U'];

  let completed = 0;
  for (const br of BITRATES) {
    const variantDir = path.join(outputDir, br.label);
    if (!fs.existsSync(variantDir)) {
      fs.mkdirSync(variantDir, { recursive: true });
    }

    const cmd = [
      'ffmpeg', '-i', `"${sourceFile}"`,
      '-c:a', 'aac', '-b:a', br.bitrate,
      '-hls_time', '10',
      '-hls_list_size', '0',
      '-hls_segment_filename', `"${path.join(variantDir, 'segment_%03d.ts')}"`,
      `"${path.join(variantDir, 'playlist.m3u8')}"`,
      '-y',
    ].join(' ');

    exec(cmd, (err) => {
      if (err) {
        console.error(`[TRANSCODER] Error encoding ${br.label}:`, err.message);
      }
      completed++;
      if (completed === BITRATES.length) {
        // Write master playlist
        for (const b of BITRATES) {
          masterPlaylist.push(`#EXT-X-STREAM-INF:BANDWIDTH=${b.bandwidth},CODECS="mp4a.40.2"`);
          masterPlaylist.push(`${b.label}/playlist.m3u8`);
        }
        fs.writeFileSync(path.join(outputDir, 'master.m3u8'), masterPlaylist.join('\n'));
        console.log(`[TRANSCODER] Complete: song ${songId}`);
        if (callback) callback(null, outputDir);
      }
    });
  }
}

function generateDemoHls(outputDir, songId) {
  const manifest = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    '#EXT-X-TARGETDURATION:10',
    '#EXT-X-MEDIA-SEQUENCE:0',
    '#EXTINF:10.000,',
    'segment_0.ts',
    '#EXTINF:10.000,',
    'segment_1.ts',
    '#EXTINF:10.000,',
    'segment_2.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');

  fs.writeFileSync(path.join(outputDir, 'playlist.m3u8'), manifest);

  // Write minimal TS segments
  for (let i = 0; i < 3; i++) {
    const segPath = path.join(outputDir, `segment_${i}.ts`);
    if (!fs.existsSync(segPath)) {
      fs.writeFileSync(segPath, Buffer.alloc(188, 0x47));
    }
  }

  const master = [
    '#EXTM3U',
    '#EXT-X-STREAM-INF:BANDWIDTH=320000,CODECS="mp4a.40.2"',
    'playlist.m3u8',
  ].join('\n');
  fs.writeFileSync(path.join(outputDir, 'master.m3u8'), master);
}

module.exports = { transcodeToHls, checkFfmpeg };
