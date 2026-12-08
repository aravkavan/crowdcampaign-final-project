// Starts the demo data over: deletes EVERY campaign (with its ideas, scores, pictures and
// posters) and loads the 25 demo campaigns again. Accounts stay (NYUgrader, the owners, the
// people and anyone else), and so do the Results page numbers and the tracker's run history.
// This can't be undone.
//   npm run fresh-demo
import { hasDatabaseUrl, pool, query } from '../src/db.js';
import { explainStartupError } from '../src/lib/startupErrors.js';
import { migrate } from '../src/migrate.js';
import { seedDemo } from './seed.js';

try {
  if (!hasDatabaseUrl()) throw Object.assign(new Error('DATABASE_URL is missing'), { code: 'NO_DATABASE_URL' });
  await migrate();
  const { rowCount } = await query('DELETE FROM campaigns');
  console.log(`Deleted ${rowCount} campaign${rowCount === 1 ? '' : 's'} (with their ideas, scores and pictures).\n`);
  await seedDemo();
} catch (err) {
  console.error(explainStartupError(err));
  process.exitCode = 1;
} finally {
  await pool.end();
}
