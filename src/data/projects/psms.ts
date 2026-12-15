import type { Project } from '../../types';

const project: Project = {
  slug: 'psms',
  name: 'Property Supplies Management System',
  shortName: 'PSMS',
  tagline: 'Office supplies, tracked from shelf to ledger.',
  description:
    'A web system for the Property Section to monitor office supply stock, record every stock-in and stock-out, and keep a clean ledger of movements.',
  category: 'Inventory',
  status: 'live',
  accent: '#38bdf8',
  order: 1,
  owner: 'Property Section',
  problem:
    'Office supply counts, issuances and re-orders were hard to verify. Knowing what was on the shelf, what was running low and who received what took manual checking.',
  solution:
    'One catalog with live stock levels, one-tap IN / OUT transactions and an automatic ledger, so stock status and alerts are always current and every movement is traceable.',
  features: [
    { title: 'Stock IN / OUT in one tap', description: 'Record receipts and issuances straight from each item card, with quantities updating instantly.' },
    { title: 'Live stock status', description: 'Every item shows FULL, NORMAL, LOW or EMPTY with a stock-level bar and unit of measure.' },
    { title: 'Ledger view', description: 'A running ledger per item so every movement can be audited.' },
    { title: 'Reports & summary', description: 'Summaries and exportable reports for the Property Section and management.' },
    { title: 'Stock alerts', description: 'A persistent alert counter highlights items that need replenishment.' },
    { title: 'Master data', description: 'Personnel, suppliers and categories managed in one place, with user management for access control.' },
    { title: 'Grid & list views', description: 'Browse as photo cards or a dense list, with search, category, status and sort filters.' },
    { title: 'Export', description: 'Export inventory data on demand for audits and offline reporting.' },
  ],
  metrics: [
    { label: 'Items in catalog', value: 160 },
    { label: 'Active stock alerts', value: 61 },
    { label: 'Stock status levels', value: 4 },
    { label: 'Modules', value: 7 },
  ],
  screens: [
    {
      src: '/projects/psms/inventory.webp',
      title: 'Supplies Inventory',
      caption: 'Photo-card catalog with live stock bars, status tags and IN / OUT actions.',
    },
  ],
  live: [{ label: 'PSMS', url: 'https://psms.limaywaterdistrict.gov.ph/dashboard' }],
  tech: ['React', 'TypeScript', 'Vite', 'REST API'],
  roadmap: [
    { label: 'Inventory catalog with stock IN / OUT', state: 'done' },
    { label: 'Ledger view & reports', state: 'done' },
    { label: 'Feeds the LIWAD Master Hub', state: 'done' },
    { label: 'Add your next milestone here', state: 'next' },
  ],
  connects: ['hub'],
};

export default project;
