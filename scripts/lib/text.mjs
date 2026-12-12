export function normalizeWhitespace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

// Key used to recognise the same paper across sources even when markup or punctuation differs.
export function titleKey(title) {
  return String(title ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\\[a-z]+/gi, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isNonPaperTitle(title) {
  return /^(proceedings|front matter|preface|table of contents|message from|welcome message|program chairs?' report|committee|organizing committee)/i.test(
    title,
  );
}
