import type { ImageMetadata } from 'astro';
import content from '../data/content.json';

export const { meta, sectors, services, details } = content;

const modules = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.{png,jpg}', { eager: true });
export const photo = (name: string | number): ImageMetadata => {
  const key = typeof name === 'number' ? `p${name}` : name;
  const found = modules[`../assets/photos/${key}.png`] ?? modules[`../assets/photos/${key}.jpg`];
  if (!found) throw new Error(`Missing photo: ${key}`);
  return found.default;
};

/** Portrait on the About page. Set to 'chairman' to restore the original photo. */
export const chairmanPhoto = 'chairman';

export const contact = {
  company: 'FALAH GLOBAL CO.',
  addressLines: [
    'Office 101, First Floor, Building No. 3256',
    'Asmar Ibn Mudhris Street, Al Jumah District',
    'Al-Madinah Al-Munawarah 42316',
    'Kingdom of Saudi Arabia',
  ],
  shortAddress: 'Short National Address: DMAN3256',
  emails: ['contact@falah-global.com', 'info@falah-global.com'],
  careers: 'careers@falah-global.com',
  chairman: 'chairman@falah-global.com',
  phone: '+966-55-820-2463',
  phoneHref: 'tel:+966558202463',
  mapSrc:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d907.9!2d39.6216393!3d24.4482794!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x15bdbf97f044bdf1%3A0x89b6cb677057254!2sDMAN3256%2C%203256%20Prence%20Abdul%20Mohsen%20Ibn%20Abdul%20Aziz%20Rd%2C%20Madinah%2042316%2C%20Saudi%20Arabia!5e0!3m2!1sen!2ssa!4v1!5m2!1sen!2ssa',
};

export const aboutLinks = [
  { label: 'Company Overview', href: '/about#overview' },
  { label: 'Vision & Mission', href: '/about#vision' },
  { label: 'GM Message', href: '/about#gm-message' },
  { label: 'Leadership', href: '/about#leadership' },
  { label: 'Core Values', href: '/about#values' },
  { label: 'Safety & Quality', href: '/about#safety-quality-compliance' },
  { label: 'Sustainability', href: '/about#sustainability-esg' },
  { label: 'Our Commitment to Excellence', href: '/about#excellence' },
];

/** Shorter labels the original navigation uses for two sectors. */
const navLabel: Record<string, string> = {
  'maintenance-upgradation-projects': 'Maintenance & Upgradation',
  'special-strategic-projects': 'Special & Strategic',
};

export const sectorLinks = sectors.map((s) => ({
  label: navLabel[s.slug] ?? s.title,
  href: `/sectors#${s.slug}`,
}));

export const serviceLinks = services.map((s) => ({ label: s.title, href: `/services/${s.slug}` }));

export const sectorPhoto: Record<string, { n: number; alt: string }> = {
  'energy-power': { n: 73, alt: 'Refinery distillation columns at dusk' },
  'water-environmental': { n: 69, alt: 'Reverse osmosis membrane hall in a desalination plant' },
  'infrastructure-transportation': { n: 71, alt: 'Highway interchange at sunset' },
  'industrial-manufacturing': { n: 67, alt: 'Industrial plant with storage tanks and process columns' },
  'buildings-real-estate': { n: 75, alt: 'Glass commercial towers in a landscaped business district' },
  'marine-offshore-structures': { n: 68, alt: 'Offshore platform lit up at night' },
  'mining-metals': { n: 79, alt: 'Conveyor crossing an open-pit mine' },
  'hydrogen-energy-transition': { n: 81, alt: 'Electrolyser hall at a hydrogen production plant' },
  'maintenance-upgradation-projects': { n: 84, alt: 'Technicians working on plant pipework' },
  'special-strategic-projects': { n: 86, alt: 'Operators in a digital command centre' },
};

export const servicePhoto: Record<string, { n: number; alt: string }> = {
  'project-program-management': { n: 93, alt: 'Site engineers reading drawings beside a steel structure at sunset' },
  'engineering-design': { n: 72, alt: 'Airport terminal concourse' },
  'procurement-contract-management': { n: 78, alt: 'Container port and breakwater' },
  'construction-services': { n: 85, alt: 'Scaffolded process unit under construction' },
  'testing-inspection': { n: 95, alt: 'Laboratory technicians testing soil and aggregate samples' },
  'digital-transformation': { n: 74, alt: 'Aisle of server racks in a data centre' },
  'medical-equipment-solutions': { n: 100, alt: 'MRI scanner in a clinical suite' },
};
