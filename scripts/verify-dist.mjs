import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const indexPath = path.join(root, 'www', 'index.html');
const cssPath = path.join(root, 'www', 'assets', 'tailwind.css');
const bridgePath = path.join(root, 'www', 'assets', 'native-bridge.js');

const html = fs.readFileSync(indexPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const bridge = fs.readFileSync(bridgePath, 'utf8');

// Ensure no external CDN script remains
if (html.includes('tailwindcss.min.js')) {
  throw new Error('External Tailwind CDN script was NOT stripped!');
}
if (!html.includes('./assets/tailwind.css') || !html.includes('./assets/native-bridge.js')) {
  throw new Error('Missing local CSS or native bridge script tags!');
}

// Syntax check all inline scripts + native bridge
new Function(bridge);
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .map(m => m[1])
  .filter(s => s.trim());
scripts.forEach(s => new Function(s));

// Copy compliance check
const forbidden = ['尿', '便便', '屎', '軟便', '奴才', '貓奴'];
const hits = forbidden.filter(w => html.includes(w));
if (hits.length) {
  throw new Error('Forbidden copy found: ' + hits.join(', '));
}

console.log('VERIFY_DIST_OK:', {
  htmlBytes: html.length,
  cssBytes: css.length,
  bridgeBytes: bridge.length,
  inlineScripts: scripts.length,
  externalCdnRemoved: true,
  forbiddenHits: hits.length
});
