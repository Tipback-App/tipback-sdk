// Refuses a publish whose files could expose a person: an email address other than the project's own, or a path
// from someone's machine. Runs from prepublishOnly over exactly the files npm would publish.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ALLOWED_EMAILS = new Set(['dev@tipback.app', 'security@tipback.app']);
const ALLOWED_EMAIL_SHAPES = [/^\d+\+[a-z0-9-]+@users\.noreply\.github\.com$/i, /^noreply@/i];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const LOCAL_PATH = /(?:\/home\/[A-Za-z0-9._-]+|\/Users\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+)/g;

const packed = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { encoding: 'utf8' }));
const problems = [];
for (const { path } of packed[0].files) {
  const text = readFileSync(path, 'utf8');
  for (const email of text.match(EMAIL) ?? []) {
    if (!ALLOWED_EMAILS.has(email.toLowerCase()) && !ALLOWED_EMAIL_SHAPES.some((shape) => shape.test(email))) {
      problems.push(`${path}: email address ${email.replace(/^[^@]{0,3}[^@]*/, (u) => u.slice(0, 2) + '…')}`);
    }
  }
  for (const local of text.match(LOCAL_PATH) ?? []) problems.push(`${path}: local path ${local.split(/[\\/]/).slice(0, 2).join('/')}/…`);
}
for (const field of ['author', 'contributors', 'maintainers']) {
  const value = JSON.parse(readFileSync('package.json', 'utf8'))[field];
  if (value !== undefined) problems.push(`package.json: "${field}" names a person; leave it out`);
}
if (problems.length > 0) {
  console.error(`Refusing to publish: ${problems.length} finding(s) could expose a person.\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-public: ${packed[0].files.length} files, no personal email or local path.`);
