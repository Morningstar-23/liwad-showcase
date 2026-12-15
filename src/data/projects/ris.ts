import type { Project } from '../../types';

const project: Project = {
  slug: 'ris',
  name: 'Request & Issuance System',
  shortName: 'RIS',
  tagline: 'Every material requested, issued and counted.',
  description:
    'One system for requisitions, maintenance orders and the materials & fittings ledger, with QR-coded items and a physical-count matrix.',
  category: 'Inventory & Operations',
  status: 'live',
  accent: '#34d399',
  order: 2,
  owner: 'Property Section',
  problem:
    'Materials for repairs and construction move through requests, deliveries, returns and counts. Keeping these in sync on paper made stock balances slow to trust.',
  solution:
    'A single workflow from request to issuance to return, tied to a master catalog, construction stock balances and a physical-count matrix.',
  features: [
    { title: 'Regular catalog', description: 'A searchable catalog grouped by material type (P.E., C.I., P.V.C. and more) with per-type alerts.' },
    { title: 'QR-coded items', description: 'Item codes are rendered as QR codes for fast, error-free identification.' },
    { title: 'Construction stock balances', description: 'Separate balances for construction materials, kept apart from regular O&M stock.' },
    { title: 'Physical count & allocations', description: 'A count matrix to reconcile actual stock against system records.' },
    { title: 'Delivery recording', description: 'Log supplier deliveries and stock them in against the catalog.' },
    { title: 'Maintenance orders', description: 'Issue materials against maintenance orders (MOs) with a full audit trail.' },
    { title: 'Construction projects', description: 'Link material issuances to construction projects.' },
    { title: 'Requests, returns & ledger', description: 'RIS forms, return requests, ledger view and reports in one place.' },
    { title: 'Master data', description: 'Personnel, suppliers, categories and user management.' },
  ],
  metrics: [
    { label: 'Materials tracked', value: 449 },
    { label: 'Units on hand', value: 41974 },
    { label: 'Low-stock items', value: 6 },
    { label: 'Out of stock', value: 140 },
  ],
  screens: [
    {
      src: '/projects/ris/inventory.webp',
      title: 'Inventory Dashboard',
      caption: 'KPI tiles, type-grouped catalog and per-type stock alerts.',
    },
  ],
  live: [{ label: 'RIS', url: 'https://ris.limaywaterdistrict.gov.ph/dashboard' }],
  tech: ['Ionic React', 'TypeScript', 'Vite', 'QR codes'],
  roadmap: [
    { label: 'Catalog, ledger and reports', state: 'done' },
    { label: 'Maintenance orders & construction stock', state: 'done' },
    { label: 'Physical count matrix', state: 'done' },
    { label: 'Add your next milestone here', state: 'next' },
  ],
  connects: ['hub', 'construction'],
};

export default project;
