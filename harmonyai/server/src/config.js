const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  host: process.env.HOST || '0.0.0.0',
  jwt: {
    secret: process.env.JWT_SECRET || 'harmonyai_dev_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  db: {
    path: path.resolve(__dirname, '..', process.env.DB_PATH || '../storage/db/harmonyai.db'),
  },
  storage: {
    audio: path.resolve(__dirname, '..', process.env.AUDIO_STORAGE_PATH || '../storage/audio'),
    hls: path.resolve(__dirname, '..', process.env.HLS_STORAGE_PATH || '../storage/hls'),
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || null,
  },
};

module.exports = config;
