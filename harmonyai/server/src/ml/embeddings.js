/**
 * TF-IDF based text embeddings for song metadata.
 * Used for semantic search when no external embedding API is available.
 */

class TextEmbedder {
  constructor() {
    this.vocabulary = {};
    this.idf = {};
    this.vocabSize = 0;
    this.documentCount = 0;
  }

  tokenize(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(t => t.length > 1);
  }

  buildVocabulary(documents) {
    const docFreq = {};
    this.documentCount = documents.length;

    for (const doc of documents) {
      const tokens = new Set(this.tokenize(doc));
      for (const token of tokens) {
        docFreq[token] = (docFreq[token] || 0) + 1;
        if (!(token in this.vocabulary)) {
          this.vocabulary[token] = this.vocabSize++;
        }
      }
    }

    // Compute IDF
    for (const [token, freq] of Object.entries(docFreq)) {
      this.idf[token] = Math.log(this.documentCount / (1 + freq));
    }
  }

  embed(text) {
    const tokens = this.tokenize(text);
    const tf = {};
    for (const t of tokens) {
      tf[t] = (tf[t] || 0) + 1;
    }

    // Normalize TF
    const maxTf = Math.max(...Object.values(tf), 1);

    const vec = new Float64Array(Math.min(this.vocabSize, 256)); // Cap dimension
    for (const [token, count] of Object.entries(tf)) {
      const idx = this.vocabulary[token];
      if (idx !== undefined && idx < vec.length) {
        const normalizedTf = count / maxTf;
        const idfVal = this.idf[token] || 0;
        vec[idx] = normalizedTf * idfVal;
      }
    }

    // L2 normalize
    let norm = 0;
    for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < vec.length; i++) vec[i] /= norm;
    }

    return vec;
  }
}

const embedder = new TextEmbedder();

module.exports = { TextEmbedder, embedder };
