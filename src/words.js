// Hyphens and punctuation read as spaces, so "multi-agent" and "multi agent" are the same word.
export function plainWords(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu, ' ').trim();
}
