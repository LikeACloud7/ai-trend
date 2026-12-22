export function VenueTag({ paper }) {
  return (
    <span className={`venue-tag venue-${paper.conference}`}>
      {paper.conferenceName} {paper.year}
    </span>
  );
}

export function MarkTag({ mark }) {
  if (!mark) return null;
  return <span className={`mark-tag mark-${mark}`}>{mark === 'oral' ? 'Oral' : 'Spotlight'}</span>;
}
