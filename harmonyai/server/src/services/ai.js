const config = require('../config');
const { queryAll } = require('../database/init');

/**
 * AI Service — LLM-driven playlist generation
 * Uses OpenAI-compatible API when key is available, falls back to keyword search.
 */

const PLAYLIST_PROMPT_TEMPLATE = `You are a music recommendation assistant that ONLY responds in valid JSON.
Create a list of {count} unique songs based on the following query: "{prompt}"

Response format - a JSON array of objects, each with these exact keys:
[
  { "title": "Song Title", "artist": "Artist Name", "album": "Album Title" }
]

Only respond with the JSON array, no other text.`;

async function generatePlaylist(prompt, count = 10) {
  if (config.openai.apiKey) {
    return generateWithLLM(prompt, count);
  }
  return generateWithKeywordFallback(prompt, count);
}

async function generateWithLLM(prompt, count) {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.openai.apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4',
        messages: [
          {
            role: 'user',
            content: PLAYLIST_PROMPT_TEMPLATE
              .replace('{count}', String(count))
              .replace('{prompt}', prompt),
          },
        ],
        temperature: 0.8,
        max_tokens: 2000,
      }),
    });

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('Empty LLM response');
    }

    // Parse JSON from response (handle markdown code blocks)
    let cleaned = content.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }

    const songs = JSON.parse(cleaned);

    return {
      source: 'llm',
      prompt,
      songs: songs.map(s => ({
        title: s.title,
        artist: s.artist,
        album: s.album || 'Unknown Album',
      })),
    };
  } catch (err) {
    console.error('[AI] LLM error, falling back to keyword search:', err.message);
    return generateWithKeywordFallback(prompt, count);
  }
}

function generateWithKeywordFallback(prompt, count) {
  // Extract keywords from prompt
  const keywords = prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2 && !['the', 'and', 'for', 'with', 'that', 'this', 'some', 'want', 'like', 'make', 'play', 'songs', 'music', 'playlist'].includes(w));

  let songs = [];

  // Try matching by genre/mood
  for (const keyword of keywords) {
    const pattern = `%${keyword}%`;
    const matches = queryAll(
      `SELECT s.id, s.title, a.name as artist, al.title as album, s.genre, s.mood
       FROM songs s
       JOIN artists a ON a.id = s.artist_id
       LEFT JOIN albums al ON al.id = s.album_id
       WHERE LOWER(s.genre) LIKE ? OR LOWER(s.mood) LIKE ? OR LOWER(s.title) LIKE ? OR LOWER(a.name) LIKE ?
       LIMIT ?`,
      [pattern, pattern, pattern, pattern, count]
    );
    songs.push(...matches);
  }

  // Deduplicate
  const seen = new Set();
  songs = songs.filter(s => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  }).slice(0, count);

  // If not enough matches, fill with random songs
  if (songs.length < count) {
    const filler = queryAll(
      `SELECT s.id, s.title, a.name as artist, al.title as album
       FROM songs s
       JOIN artists a ON a.id = s.artist_id
       LEFT JOIN albums al ON al.id = s.album_id
       ORDER BY RANDOM()
       LIMIT ?`,
      [count - songs.length]
    );
    songs.push(...filler.filter(f => !seen.has(f.id)));
  }

  return {
    source: 'keyword_fallback',
    prompt,
    songs: songs.map(s => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
      album: s.album || 'Unknown Album',
    })),
  };
}

module.exports = { generatePlaylist };
