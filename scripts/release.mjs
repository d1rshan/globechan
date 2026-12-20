// Cut a GitHub release: `npm run release -- patch|minor|major [--dry]`.
// Publishing it triggers .github/workflows/deploy.yml, which deploys that tag.
// The tag is the version; package.json isn't bumped.
import { execFileSync } from 'node:child_process';

const [kind, flag] = process.argv.slice(2);
if (!['patch', 'minor', 'major'].includes(kind)) {
  console.error('usage: npm run release -- patch|minor|major [--dry]');
  process.exit(1);
}
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8' }).trim();
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};

if (run('git', ['branch', '--show-current']) !== 'master') fail('not on master');
if (run('git', ['status', '--porcelain'])) fail('working tree not clean');
run('git', ['fetch', 'origin', 'master', '--tags']);
if (run('git', ['rev-parse', 'HEAD']) !== run('git', ['rev-parse', 'origin/master'])) {
  fail('master differs from origin/master: pull or push first');
}

const tags = run('git', ['tag', '--list', 'v*.*.*'])
  .split('\n')
  .filter((t) => /^v\d+\.\d+\.\d+$/.test(t))
  .map((t) => t.slice(1).split('.').map(Number))
  .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
const [maj, min, pat] = tags.at(-1) ?? [0, 0, 0];
const next = { major: [maj + 1, 0, 0], minor: [maj, min + 1, 0], patch: [maj, min, pat + 1] }[kind];
const tag = `v${next.join('.')}`;

console.log(`${tags.length ? `v${[maj, min, pat].join('.')}` : '(none)'} -> ${tag}`);
if (flag === '--dry') process.exit(0);
console.log(run('gh', ['release', 'create', tag, '--target', 'master', '--generate-notes', '--title', tag]));
