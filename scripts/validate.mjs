import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const indexPath = join(root, 'index.html');
const html = readFileSync(indexPath, 'utf8');
const script = readFileSync(join(root, 'assests', 'js', 'script.js'), 'utf8');
const styles = readFileSync(join(root, 'assests', 'css', 'style.css'), 'utf8');
const errors = [];

const requiredSnippets = [
  'Web3 Business Development Strategist',
  '10+ project listings supported',
  '3</strong>',
  'Request current CV',
  'nirmalqayyumbaig@gmail.com',
  'https://calendly.com/nirmalqayyumbaig',
  'https://x.com/nirmalbaignx',
  'https://t.me/nirmalbaigcex',
  'https://www.linkedin.com/in/nirmal-baig/',
  'id="track-record"',
  'id="capabilities"',
  'id="process"',
  'id="experience"',
  'id="faq"',
  'id="contact"',
  'robot-hero.svg',
  'og-nirmal-baig.webp',
  'simplex-noise.min.js',
  'SplitText.min.js',
  'bootstrap.js',
  'data-proof-source="listings"',
  'data-proof-target="engagements"'
];
for (const snippet of requiredSnippets) {
  if (!html.includes(snippet)) errors.push(`Missing required content: ${snippet}`);
}

const bannedContent = [
  /guaranteed\s+(?:listing|funding)/i,
  /testimonial[_ -]section/i
];
for (const pattern of bannedContent) {
  if (pattern.test(html)) errors.push(`Banned legacy or unsafe content matched: ${pattern}`);
}

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
if (duplicateIds.length) errors.push(`Duplicate IDs: ${duplicateIds.join(', ')}`);

for (const [index, tag] of [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]).entries()) {
  if (!/\bwidth="\d+"/i.test(tag) || !/\bheight="\d+"/i.test(tag)) {
    errors.push(`Image ${index + 1} is missing numeric width and height attributes: ${tag}`);
  }
}

for (const match of html.matchAll(/(?:src|href)="(\.\/[^"?#]+)["?#]/g)) {
  const localPath = join(root, match[1].replace(/^\.\//, ''));
  if (!existsSync(localPath)) errors.push(`Missing local asset: ${match[1]}`);
}

const walk = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  if (entry.name === '.git' || entry.name === 'node_modules') return [];
  const path = join(directory, entry.name);
  return entry.isDirectory() ? walk(path) : [path];
});

const files = walk(root);

const optimizedAssets = [
  ['assests/img/og-nirmal-baig.webp', 200_000]
];
for (const [asset, maximumBytes] of optimizedAssets) {
  const assetPath = join(root, asset);
  if (!existsSync(assetPath)) errors.push(`Missing optimized asset: ${asset}`);
  else if (statSync(assetPath).size >= maximumBytes) errors.push(`${asset} must be smaller than ${maximumBytes} bytes`);
}

for (const oldAsset of ['assests/img/og-nirmal-baig.png', 'assests/img/og-nirmal-baig.jpeg']) {
  if (existsSync(join(root, oldAsset))) errors.push(`Unoptimized source asset must not ship: ${oldAsset}`);
}

if (!styles.includes('@font-face') || !styles.includes('SpaceGrotesk-Variable.woff2') || !styles.includes('Inter-Variable.woff2')) {
  errors.push('Self-hosted display and body fonts are not fully configured');
}
if (!script.includes("lenis.on('scroll', ScrollTrigger.update)") || !script.includes('gsap.ticker.add(updateLenis)') || !script.includes('lenis.raf(time * 1000)')) {
  errors.push('Lenis must be synchronized to the GSAP ticker and ScrollTrigger');
}
if (!script.includes('fromTo') || /(?:gsap|timeline|\btl)\.from\s*\(/.test(script)) {
  errors.push('Reveal animations must use explicit GSAP fromTo states');
}
if (!script.includes("window.addEventListener('pageshow'") || !script.includes('event.persisted') || !script.includes('forceHeroFinal')) {
  errors.push('The bfcache-safe loader final-state guard is missing');
}
if (!styles.includes('html.js:not(.hero-revealed)') || !styles.includes('.proof-relay-ghost')) {
  errors.push('The pre-hidden hero state or connected proof relay styles are missing');
}
if (!html.includes('<div class="loader-mark">NIRMAL</div>') || !html.includes('rel="me"')) {
  errors.push('Loader identity or machine-readable official profiles are missing');
}
if (html.includes('more than 10 blockchain project listings')) {
  errors.push('Project-listing evidence must use the exact 10+ claim');
}

for (const match of html.matchAll(/<a\b[^>]*href="(?:https?:|mailto:)[^"]+"[^>]*>/gi)) {
  const tag = match[0];
  if (!/target="_blank"/i.test(tag) || !/rel="noopener noreferrer"/i.test(tag) || !/data-track="[^"]+"/i.test(tag)) {
    errors.push(`Outbound link is missing target, rel, or tracking metadata: ${tag}`);
  }
}
if (/requestAnimationFrame\s*\(\s*tick\s*\)/.test(script)) errors.push('A manual Lenis requestAnimationFrame(tick) loop remains');
if (!script.includes('new SimplexNoise') || !script.includes('new Swiper') || !script.includes('new SplitText')) {
  errors.push('RainbowScroll, Swiper, or SplitText initialization is missing');
}

const privateExtensions = new Set(['.pdf', '.doc', '.docx']);
const allowedPublicDocs = new Set([join(root, 'assests', 'files', 'Nirmal-Baig-CV.pdf')]);
const privateFiles = files.filter((file) => privateExtensions.has(extname(file).toLowerCase()) && !allowedPublicDocs.has(file));
if (privateFiles.length) errors.push(`Private document files must not ship: ${privateFiles.map((file) => file.slice(root.length + 1)).join(', ')}`);

const suspiciousNames = /(resume|curriculum|client|1910|pssltd|omicron|lilipad|alosant|getray|puck|happy.?ring|semicon)/i;
const suspiciousFiles = files.filter((file) => suspiciousNames.test(file.slice(root.length + 1)));
if (suspiciousFiles.length) errors.push(`Unapproved legacy filenames remain: ${suspiciousFiles.map((file) => file.slice(root.length + 1)).join(', ')}`);

for (const file of files.filter((path) => ['.html', '.css', '.js', '.mjs', '.json', '.md', '.txt'].includes(extname(path).toLowerCase()))) {
  if (statSync(file).size > 2_000_000) errors.push(`Unexpectedly large text file: ${file.slice(root.length + 1)}`);
}

if (errors.length) {
  console.error('Validation failed:\n');
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Validation passed: ${files.length} project files, ${ids.length} unique IDs, and all local references resolved.`);
