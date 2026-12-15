import type { Project } from '../../types';

const project: Project = {
  slug: 'hub',
  name: 'LIWAD Master Hub',
  shortName: 'Hub',
  tagline: 'One executive view across every inventory.',
  description:
    'A view-only dashboard for project managers and executives that rolls up data from PSMS and RIS into a single organization-wide summary.',
  category: 'Executive Dashboard',
  status: 'live',
  accent: '#a78bfa',
  order: 4,
  owner: 'Management',
  problem:
    'Managers had to open each inventory system separately to see overall stock value, low stock and empty items across departments.',
  solution:
    'A read-only hub that pulls from PSMS and RIS and presents combined totals, alerts and period comparisons, with no risk of editing source data.',
  features: [
    { title: 'Hub gateway', description: 'Organization-wide KPIs: total stock value, active items, combined low and empty alerts.' },
    { title: 'Executive Pulse', description: 'Compare Office Supplies and Materials & Fittings side by side, with period inflow and outflow.' },
    { title: 'Department switcher', description: 'Jump into the live monitoring view of each connected inventory system.' },
    { title: 'Year selector', description: 'Switch the reporting year (2024–2027) for historical and forward views.' },
    { title: 'Consolidated restock alerts', description: 'Inspect all low and empty alerts from every department in a single report.' },
    { title: 'View-only by design', description: 'Safe for executives: nothing on the hub can change source data.' },
  ],
  metrics: [
    { label: 'Org stock value', value: 147180.64, prefix: '₱', decimals: 2 },
    { label: 'Active items', value: 420 },
    { label: 'Low-stock alerts', value: 32 },
    { label: 'Empty-stock alerts', value: 189 },
  ],
  screens: [
    { src: '/projects/hub/gateway.webp', title: 'Hub Gateway', caption: 'Cross-department totals and the Executive Pulse entry point.' },
  ],
  live: [
    {
      label: 'Master Hub',
      url: 'http://172.16.0.183/hub/hub',
      internal: true,
      note: 'The Hub runs on the office network. Connect to the LAN, then load the live view.',
    },
  ],
  tech: ['React', 'TypeScript', 'Vite', 'Read-only API'],
  roadmap: [
    { label: 'Aggregate PSMS + RIS data', state: 'done' },
    { label: 'Executive Pulse comparison report', state: 'done' },
    { label: 'Add your next milestone here', state: 'next' },
  ],
  connects: ['psms', 'ris'],
};

export default project;
