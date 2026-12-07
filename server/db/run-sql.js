// Lab 13: runs one SQL file with the same database settings the server uses
// (server/.env), so setup does not need psql or a typed password.
//   npm run db:lab13
// The file name comes from the npm script. Only files in server/db can run.
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { pool } from '../src/db.js'

const name = basename(process.argv[2] ?? '')
if (!name.endsWith('.sql')) {
  console.error('Usage: node db/run-sql.js <file in server/db>.sql')
  process.exit(1)
}

try {
  const sql = readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
  // With no parameters, pg sends the whole file at once, like psql -f.
  const results = [await pool.query(sql)].flat()
  console.log(`Ran ${name}.`)
  const last = results.at(-1)
  if (last?.rows?.length) console.table(last.rows)
} catch (error) {
  console.error(`Running ${name} failed:`, error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
