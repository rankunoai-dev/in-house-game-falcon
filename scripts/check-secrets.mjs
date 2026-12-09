// Fails if the frontend build contains anything that looks like a credential
// or a server-only setting. Usage: node scripts/check-secrets.mjs dist
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2] || 'dist';
if (!fs.existsSync(dir)) {
  console.error(`check-secrets: "${dir}" not found. Run "npm run build" first.`);
  process.exit(2);
}

const FORBIDDEN = [
  /AZURE_CLIENT_SECRET/,
  /AZURE_TENANT_ID/,
  /AZURE_CLIENT_ID/,
  /SESSION_SECRET/,
  /SHAREPOINT_DRIVE_ID/,
  /client_secret/i,
  /login\.microsoftonline\.com/,
  /graph\.microsoft\.com/,
  /Falconrise_Carnival\//, // internal SharePoint folder paths
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./, // JWT-shaped strings
];

// Optionally also scan for the literal values in a local .env, if present.
if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^(AZURE_[A-Z_]+|SESSION_SECRET|SHAREPOINT_[A-Z_]+)=(.{8,})$/);
    if (m && !m[2].startsWith('replace-with')) FORBIDDEN.push(new RegExp(m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
}

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html|css|json|map|txt)$/.test(e.name)) files.push(p);
  }
})(dir);

let failed = false;
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  for (const re of FORBIDDEN) {
    if (re.test(text)) {
      console.error(`✗ ${f} matches ${re}`);
      failed = true;
    }
  }
}
if (failed) process.exit(1);
console.log(`✓ No credentials or server-only settings found in ${files.length} build files.`);
