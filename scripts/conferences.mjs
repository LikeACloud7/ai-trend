// Registry of tracked venues. `expectedMonth` is the month (1-12) by which the accepted list is
// normally public; it only drives the "upcoming" label, never whether a venue is probed.
// The order here is the order the venues appear in on the site.

export const CONFERENCES = [
  {
    id: 'acl',
    name: 'ACL',
    source: 'acl',
    event: 'acl',
    mainSuffixes: ['long', 'short', 'main'],
    expectedMonth: 7,
  },
  {
    id: 'emnlp',
    name: 'EMNLP',
    source: 'acl',
    event: 'emnlp',
    mainSuffixes: ['main', 'long', 'short'],
    expectedMonth: 11,
  },
  {
    id: 'naacl',
    name: 'NAACL',
    source: 'acl',
    event: 'naacl',
    mainSuffixes: ['main', 'long', 'short'],
    expectedMonth: 6,
    // Not held every year, so the status report does not announce a next edition.
    irregular: true,
  },
  {
    id: 'colm',
    name: 'COLM',
    source: 'virtual',
    host: 'colm.cc',
    // First held in 2024.
    firstYear: 2024,
    expectedMonth: 9,
  },
  {
    id: 'neurips',
    name: 'NeurIPS',
    source: 'virtual',
    host: 'neurips.cc',
    expectedMonth: 10,
  },
  {
    id: 'iclr',
    name: 'ICLR',
    source: 'virtual',
    host: 'iclr.cc',
    expectedMonth: 3,
  },
  {
    id: 'icml',
    name: 'ICML',
    source: 'virtual',
    host: 'icml.cc',
    expectedMonth: 6,
  },
];

export function getConference(id) {
  return CONFERENCES.find((conference) => conference.id === id);
}
