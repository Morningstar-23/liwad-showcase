import type { Project } from '../../types';

const project: Project = {
  slug: 'electric-psds',
  name: 'Electric Monitoring & PSDS',
  shortName: 'Electric + PSDS',
  tagline: 'Pump-station power bills and datasheets in one workspace.',
  description:
    'Two workspaces in one platform: electricity consumption and billing for every pump station, plus a technical datasheet for each station.',
  category: 'Monitoring & Data',
  status: 'live',
  accent: '#fbbf24',
  order: 3,
  owner: 'Operations',
  problem:
    'Power bills for dozens of pump stations and the technical data for each station lived in separate spreadsheets, so spotting billing discrepancies or fleet capacity was slow.',
  solution:
    'Monthly kWh and bill data is entered once per station, charted automatically and checked for discrepancies. A second workspace holds every station’s datasheet and installation records.',
  features: [
    { title: 'Consumption dashboards', description: 'Monthly kWh and amount-due charts, plus a consumption-share breakdown per station.' },
    { title: 'Bill discrepancy checks', description: 'Stations whose bills differ from recorded readings are flagged automatically.' },
    { title: 'Monthly data entry', description: 'Fast entry screens for readings and billing per pump station and year.' },
    { title: 'Annual report', description: 'One-click export / print of the full-year report.' },
    { title: 'PSDS dashboard', description: 'Stations reporting, fleet discharge capacity, total pump rating and genset ratings at a glance.' },
    { title: 'Station technical hub', description: 'Pump, motor and installation details for each station in one place.' },
    { title: 'Datasheet entry & reports', description: 'Monthly datasheet entry and detailed reports per station.' },
    { title: 'Workspaces & themes', description: 'Switch between Electric and PSDS workspaces, with dark and light themes.' },
  ],
  metrics: [
    { label: 'Pump stations', value: 33 },
    { label: 'kWh consumed (2026)', value: 1.84, suffix: 'M', decimals: 2 },
    { label: 'Billed (2026)', value: 19.02, prefix: '₱', suffix: 'M', decimals: 2 },
    { label: 'With bill discrepancies', value: 22 },
    { label: 'Fleet discharge (LPS)', value: 286.9, decimals: 1 },
    { label: 'Stations reporting', value: '34 / 37' },
  ],
  screens: [
    { src: '/projects/electric/dashboard.webp', title: 'Electric Dashboard', caption: 'Consumption, billing and average rate per kWh across the fleet.' },
    { src: '/projects/electric/psds.webp', title: 'PSDS Dashboard', caption: 'Discharge capacity ranked by station, pump and genset ratings.' },
  ],
  live: [
    { label: 'Electric Monitoring', url: 'https://electric.limaywaterdistrict.gov.ph/dashboard' },
    { label: 'PSDS', url: 'https://electric.limaywaterdistrict.gov.ph/psds/dashboard' },
  ],
  tech: ['React', 'TypeScript', 'Vite', 'Charts'],
  roadmap: [
    { label: 'Electric consumption & billing', state: 'done' },
    { label: 'PSDS datasheets', state: 'done' },
    { label: 'Bill discrepancy detection', state: 'done' },
    { label: 'Add your next milestone here', state: 'next' },
  ],
};

export default project;
