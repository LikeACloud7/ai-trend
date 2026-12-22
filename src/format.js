const formatter = new Intl.NumberFormat('en-US');
export const number = (value) => formatter.format(value);
export const percent = (value) => `${(value * 100).toFixed(value < 0.1 ? 1 : 0)}%`;

const MARK_LABELS = { oral: 'Oral', spotlight: 'Spotlight' };

export function downloadCsv(papers) {
  // Titles and names come from other sites. A leading apostrophe keeps a spreadsheet from running one as a formula.
  const quote = (value) => `"${String(value ?? '').replace(/^(?=\s*[=+\-@])/, "'").replaceAll('"', '""')}"`;
  const lines = [['title', 'authors', 'venue', 'year', 'presentation', 'topics', 'url'].join(',')];
  for (const paper of papers) {
    const row = [
      paper.title,
      paper.authors.join('; '),
      paper.conferenceName,
      paper.year,
      MARK_LABELS[paper.mark] ?? '',
      paper.topics.map((topic) => topic.label).join('; '),
      paper.url,
    ];
    lines.push(row.map(quote).join(','));
  }
  // The byte order mark lets Excel read accented author names correctly.
  const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'papers.csv';
  link.click();
  URL.revokeObjectURL(url);
}
