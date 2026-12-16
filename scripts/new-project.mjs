#!/usr/bin/env node
// Usage: npm run new-project my-slug
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const slug = (process.argv[2] || '').toLowerCase().replace(/[^a-z0-9-]/g, '-');
if (!slug) {
  console.error('Usage: npm run new-project <slug>   e.g. npm run new-project payroll-v2');
  process.exit(1);
}
const dir = join('src', 'data', 'projects');
const file = join(dir, `${slug}.ts`);
if (existsSync(file)) {
  console.error(`Already exists: ${file}`);
  process.exit(1);
}
const order = readdirSync(dir).filter((f) => f.endsWith('.ts')).length + 1;
mkdirSync(join('public', 'projects', slug), { recursive: true });

writeFileSync(
  file,
  `import type { Project } from '../../types';

const project: Project = {
  slug: '${slug}',
  name: 'New System Name',
  shortName: 'NEW',
  tagline: 'One-line pitch.',
  description: 'Two sentences about what it is.',
  category: 'Category',
  status: 'planned', // live | testing | development | planned | maintenance | archived
  accent: '#38bdf8',
  order: ${order},
  owner: 'Section / Department',
  problem: 'What was painful before.',
  solution: 'How this system fixes it.',
  features: [{ title: 'Feature one', description: 'What it does.' }],
  metrics: [{ label: 'Example metric', value: 0 }],
  screens: [
    // drop images in public/projects/${slug}/ then reference them:
    // { src: '/projects/${slug}/dashboard.webp', title: 'Dashboard', caption: 'What this screen shows.' },
  ],
  live: [
    // { label: 'Live', url: 'https://example.gov.ph' },
  ],
  tech: ['React', 'TypeScript'],
  roadmap: [{ label: 'First milestone', state: 'next' }],
  connects: [],
};

export default project;
`,
);
console.log(`Created ${file}\nAdd screenshots to public/projects/${slug}/ and edit the file.`);