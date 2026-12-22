// Registry of tracked venues. `expectedMonth` is the month (1-12) by which the accepted list is
// normally public; it only drives the "upcoming" label, never whether a venue is probed.

export const CONFERENCES = [
  {
    id: 'iclr',
    name: 'ICLR',
    family: 'ml',
    source: 'virtual',
    host: 'iclr.cc',
    expectedMonth: 3,
  },
  {
    id: 'icml',
    name: 'ICML',
    family: 'ml',
    source: 'virtual',
    host: 'icml.cc',
    expectedMonth: 6,
  },
  {
    id: 'neurips',
    name: 'NeurIPS',
    family: 'ml',
    source: 'virtual',
    host: 'neurips.cc',
    expectedMonth: 10,
  },
  {
    id: 'colm',
    name: 'COLM',
    family: 'nlp',
    source: 'virtual',
    host: 'colm.cc',
    // First held in 2024.
    firstYear: 2024,
    expectedMonth: 9,
  },
  {
    id: 'acl',
    name: 'ACL',
    family: 'nlp',
    source: 'acl',
    event: 'acl',
    mainSuffixes: ['long', 'short', 'main'],
    expectedMonth: 7,
  },
  {
    id: 'emnlp',
    name: 'EMNLP',
    family: 'nlp',
    source: 'acl',
    event: 'emnlp',
    mainSuffixes: ['main', 'long', 'short'],
    expectedMonth: 11,
  },
  {
    id: 'naacl',
    name: 'NAACL',
    family: 'nlp',
    source: 'acl',
    event: 'naacl',
    mainSuffixes: ['main', 'long', 'short'],
    expectedMonth: 6,
    // Not held every year, so the dashboard does not announce a next edition.
    irregular: true,
  },
];

export const TRACKS = [
  { id: 'main', label: 'Main' },
  { id: 'findings', label: 'Findings' },
];

export const SOURCES = [
  { id: 'acl', name: 'ACL Anthology' },
  { id: 'openreview', name: 'OpenReview' },
  { id: 'virtual', name: 'Conference site' },
];

export function getConference(id) {
  return CONFERENCES.find((conference) => conference.id === id);
}
