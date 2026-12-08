// Creates the grader account (NYUgrader / Courant2026!), the 3 demo owners, the 25 demo people
// and the 25 demo campaigns. Safe to run any number of times: it only adds what is missing.
//   npm run seed          (adds what is missing)
//   npm run fresh-demo    (deletes every campaign first, then runs this)
import { hashPassword, verifyPassword } from '../src/auth/passwords.js';
import { hasDatabaseUrl, pool, query } from '../src/db.js';
import { explainStartupError } from '../src/lib/startupErrors.js';
import { migrate } from '../src/migrate.js';
import { DEMO_CAMPAIGNS, DEMO_OWNERS, DEMO_PASSWORD, DEMO_PEOPLE, DEMO_PROFILES } from './demo-data.js';

const GRADER = { username: 'NYUgrader', email: 'nyugrader@example.com', password: 'Courant2026!' };
const DAY_MS = 24 * 3600 * 1000;

async function ensureUser({ username, email }, password, { resetPassword = false } = {}) {
  const { rows } = await query('SELECT id, password_hash FROM users WHERE lower(username) = lower($1)', [username]);
  if (rows[0]) {
    if (resetPassword && !(await verifyPassword(password, rows[0].password_hash))) {
      await query(
        'UPDATE users SET password_hash = $1, token_version = token_version + 1, updated_at = now() WHERE id = $2',
        [await hashPassword(password), rows[0].id],
      );
      console.log(`  reset the password of ${username}`);
    }
    return rows[0].id;
  }
  const { rows: emailTaken } = await query('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email]);
  const created = await query(
    'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [username, emailTaken.length ? null : email, await hashPassword(password)],
  );
  console.log(`  created user ${username}`);
  return created.rows[0].id;
}

async function ensureCampaign(spec, index, organizerId, people) {
  const deadline = new Date(Date.now() + spec.daysLeft * DAY_MS);
  const startedAt = new Date(deadline.getTime() - 21 * DAY_MS);
  const { rows } = await query('SELECT id FROM campaigns WHERE organizer_id = $1 AND title = $2', [organizerId, spec.title]);
  let campaignId = rows[0]?.id;
  if (campaignId) return false; // already there: leave it exactly as it is
  const created = await query(
    `INSERT INTO campaigns (organizer_id, brand, title, brief, prize, deadline, created_at, context, brand_card)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      organizerId, spec.brand, spec.title, spec.brief, spec.prize, deadline.toISOString(),
      (spec.daysLeft < 0 ? startedAt : new Date()).toISOString(),
      JSON.stringify(spec.context), JSON.stringify({ ...spec.card, history: '', about: '' }),
    ],
  );
  campaignId = created.rows[0].id;

  // One idea per person, as the app allows. The people take turns, so a different person
  // sends the first idea of each campaign. Ideas arrive before the deadline, a few hours apart.
  for (const [n, [title, content]] of spec.ideas.entries()) {
    const author = DEMO_PEOPLE[(n + index) % DEMO_PEOPLE.length].username;
    const sentAt = new Date(deadline.getTime() - (spec.ideas.length - n) * 6 * 3600 * 1000);
    await query(
      `INSERT INTO submissions (campaign_id, author_id, title, content, created_at) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (campaign_id, author_id) DO NOTHING`,
      [campaignId, people.get(author), title, content, sentAt.toISOString()],
    );
  }
  console.log(`  ${spec.brand}: "${spec.title}" (${spec.ideas.length ? `${spec.ideas.length} ideas, closed` : 'just posted'})`);
  return true;
}

export async function seedDemo() {
  console.log('Preparing the database...');
  await migrate();

  console.log('Accounts (hashing passwords takes a few seconds):');
  await ensureUser(GRADER, GRADER.password, { resetPassword: true });
  const owners = new Map();
  for (const owner of DEMO_OWNERS) owners.set(owner.username, await ensureUser(owner, DEMO_PASSWORD, { resetPassword: true }));
  const people = new Map();
  for (const person of DEMO_PEOPLE) people.set(person.username, await ensureUser(person, DEMO_PASSWORD));
  for (const [username, [ageGroup, country]] of Object.entries(DEMO_PROFILES)) {
    await query('UPDATE users SET age_group = $1, country = $2 WHERE lower(username) = lower($3) AND age_group IS NULL AND country IS NULL', [ageGroup, country, username]);
  }

  console.log('Campaigns and ideas:');
  let added = 0;
  for (const [index, spec] of DEMO_CAMPAIGNS.entries()) {
    if (await ensureCampaign(spec, index, owners.get(spec.owner), people)) added += 1;
  }
  if (!added) console.log('  all 25 demo campaigns are already there');

  const { rows } = await query(
    'SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM campaigns) AS campaigns, (SELECT count(*)::int FROM submissions) AS ideas',
  );
  console.log(`\nDone. The database now has ${rows[0].users} users, ${rows[0].campaigns} campaigns and ${rows[0].ideas} ideas.`);
  console.log(`Grader login:  ${GRADER.username} / ${GRADER.password}  (can manage every campaign)`);
  console.log(`Owner logins:  ${DEMO_OWNERS.map((o) => o.username).join(', ')} / ${DEMO_PASSWORD}`);
  console.log(`People logins: any of the 25 demo people (e.g. maya_makes) / ${DEMO_PASSWORD}`);
}

// Run directly (npm run seed), not when fresh-demo imports it.
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('seed.js')) {
  if (!hasDatabaseUrl()) {
    console.error(explainStartupError(Object.assign(new Error('DATABASE_URL is missing'), { code: 'NO_DATABASE_URL' })));
    process.exitCode = 1;
  } else {
    seedDemo()
      .catch((err) => {
        console.error(explainStartupError(err));
        process.exitCode = 1;
      })
      .finally(() => pool.end());
  }
}
