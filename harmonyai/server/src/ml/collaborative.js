const { queryAll } = require('../database/init');

/**
 * Implicit ALS-inspired Collaborative Filtering
 * Simplified matrix factorization using gradient descent on user-item interactions.
 * Uses listen_events as implicit feedback signals.
 */

const LATENT_FACTORS = 10;
const LEARNING_RATE = 0.01;
const REGULARIZATION = 0.02;
const ITERATIONS = 20;

let userFactors = {};
let itemFactors = {};
let trained = false;

function buildInteractionMatrix() {
  const events = queryAll(
    `SELECT user_id, song_id, SUM(duration_listened) as total_listened,
            COUNT(*) as play_count
     FROM listen_events
     GROUP BY user_id, song_id`
  );

  const matrix = {};
  const users = new Set();
  const items = new Set();

  for (const e of events) {
    if (!matrix[e.user_id]) matrix[e.user_id] = {};
    // Implicit confidence: log(1 + play_count) * normalized_duration
    const confidence = Math.log(1 + e.play_count) * Math.min(e.total_listened / 300, 1);
    matrix[e.user_id][e.song_id] = confidence;
    users.add(e.user_id);
    items.add(e.song_id);
  }

  return { matrix, users: [...users], items: [...items] };
}

function initFactors(ids) {
  const factors = {};
  for (const id of ids) {
    factors[id] = new Float64Array(LATENT_FACTORS);
    for (let k = 0; k < LATENT_FACTORS; k++) {
      factors[id][k] = (Math.random() - 0.5) * 0.1;
    }
  }
  return factors;
}

function dotProduct(a, b) {
  let sum = 0;
  for (let k = 0; k < LATENT_FACTORS; k++) {
    sum += a[k] * b[k];
  }
  return sum;
}

function train() {
  const { matrix, users, items } = buildInteractionMatrix();

  if (users.length === 0 || items.length === 0) {
    trained = false;
    return;
  }

  userFactors = initFactors(users);
  itemFactors = initFactors(items);

  // Gradient descent
  for (let iter = 0; iter < ITERATIONS; iter++) {
    for (const userId of users) {
      for (const itemId of items) {
        const rating = matrix[userId]?.[itemId] || 0;
        const prediction = dotProduct(userFactors[userId], itemFactors[itemId]);
        const error = rating - prediction;

        for (let k = 0; k < LATENT_FACTORS; k++) {
          const uOld = userFactors[userId][k];
          const iOld = itemFactors[itemId][k];
          userFactors[userId][k] += LEARNING_RATE * (error * iOld - REGULARIZATION * uOld);
          itemFactors[itemId][k] += LEARNING_RATE * (error * uOld - REGULARIZATION * iOld);
        }
      }
    }
  }

  trained = true;
  console.log(`[ML-CF] Training complete: ${users.length} users, ${items.length} items`);
}

function recommend(userId, topN = 20) {
  if (!trained) train();
  if (!userFactors[userId]) return [];

  const userVec = userFactors[userId];
  const scores = [];

  // Get items user has already interacted with
  const listened = new Set(
    queryAll('SELECT DISTINCT song_id FROM listen_events WHERE user_id = ?', [userId])
      .map(r => r.song_id)
  );

  for (const [itemId, itemVec] of Object.entries(itemFactors)) {
    const id = Number(itemId);
    if (listened.has(id)) continue; // Skip already-listened songs
    const score = dotProduct(userVec, itemVec);
    scores.push({ songId: id, score });
  }

  scores.sort((a, b) => b.score - a.score);
  return scores.slice(0, topN);
}

function retrain() {
  train();
}

module.exports = { recommend, retrain, train };
