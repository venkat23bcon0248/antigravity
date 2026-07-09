/**
 * In-memory vector store for semantic search.
 * Stores embeddings as Float64Arrays, performs cosine similarity top-K retrieval.
 */

class VectorStore {
  constructor() {
    this.vectors = [];    // { id, metadata, embedding }
    this.dimension = 0;
  }

  add(id, embedding, metadata = {}) {
    if (this.dimension === 0) {
      this.dimension = embedding.length;
    }
    this.vectors.push({ id, embedding, metadata });
  }

  clear() {
    this.vectors = [];
    this.dimension = 0;
  }

  cosineSimilarity(a, b) {
    let dot = 0, normA = 0, normB = 0;
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  search(queryEmbedding, topK = 10) {
    const scores = this.vectors.map(entry => ({
      id: entry.id,
      metadata: entry.metadata,
      score: this.cosineSimilarity(queryEmbedding, entry.embedding),
    }));

    scores.sort((a, b) => b.score - a.score);
    return scores.slice(0, topK);
  }

  get size() {
    return this.vectors.length;
  }
}

const songVectorStore = new VectorStore();

module.exports = { VectorStore, songVectorStore };
