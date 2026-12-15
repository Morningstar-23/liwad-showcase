import type { Project } from '../../types';

const project: Project = {
  slug: 'construction',
  name: 'Construction Orders & Payroll',
  shortName: 'Construction',
  tagline: 'From job order to payroll, hour by hour.',
  description:
    'Tracks construction orders, daily time in / time out for job-order personnel, an approval workflow and payroll based on the orders each person worked on.',
  category: 'Operations & Payroll',
  status: 'development',
  accent: '#e0a94b',
  order: 5,
  owner: 'Construction Section',
  problem:
    'Job-order labor hours, project assignments and payroll were compiled by hand, which made approvals and payroll computation slow and error-prone.',
  solution:
    'Daily records capture time in and out per construction order, supervisors approve them, and approved hours flow into the master calendar and payroll.',
  features: [
    { title: 'Projects & construction orders', description: 'Create projects and orders, and track which are in progress.' },
    { title: 'Daily records', description: 'Time in / time out per worker per day, per construction order.' },
    { title: 'Approval workflow', description: 'Pending records wait for review; approved hours are released to the calendar.' },
    { title: 'Master calendar', description: 'A calendar view of approved hours and activity across projects.' },
    { title: 'JO personnel', description: 'Manage job-order personnel and their assignments.' },
    { title: 'Payroll computation', description: 'Payroll is computed from the construction orders each person worked on.' },
    { title: 'Reports & stats', description: 'Labor-hours charts and summary reports.' },
    { title: 'User management', description: 'Role-based access for administrators and reviewers.' },
  ],
  metrics: [
    { label: 'Projects', value: 4 },
    { label: 'Active orders', value: 1 },
    { label: 'Approved hours', value: 128, decimals: 1 },
    { label: 'Pending approval', value: 2 },
  ],
  screens: [
    { src: '/projects/construction/overview.webp', title: 'Overview', caption: 'Active orders, approved hours and the labor-hours-by-day chart.' },
  ],
  live: [
    {
      label: 'Construction',
      url: 'http://172.16.0.183/construction/dashboard',
      internal: true,
      note: 'This system runs on the office network. Connect to the LAN, then load the live view.',
    },
  ],
  tech: ['Ionic React', 'TypeScript', 'Vite', 'PHP API', 'PostgreSQL'],
  roadmap: [
    { label: 'Projects, orders & daily records', state: 'done' },
    { label: 'Approval workflow & master calendar', state: 'done' },
    { label: 'Payroll computation', state: 'doing' },
    { label: 'Add your next milestone here', state: 'next' },
  ],
  connects: ['ris'],
};

export default project;
