import 'dotenv/config'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import bcrypt from 'bcryptjs'
import { pool } from './db.js'

async function createAdmin() {
  if (!process.stdin.isTTY) {
    throw new Error('Run this script in an interactive terminal.')
  }

  const silentOutput = new Writable({
    write(_chunk, _encoding, callback) {
      callback()
    },
  })
  const input = createInterface({
    input: process.stdin,
    output: silentOutput,
    terminal: true,
  })

  try {
    process.stdout.write('Username: ')
    const username = (await input.question('')).trim()
    process.stdout.write('\nPassword (at least 12 characters): ')
    const password = await input.question('')
    process.stdout.write('\n')

    if (!username || password.length < 12) {
      throw new Error('Provide a username and password of at least 12 characters.')
    }

    const passwordHash = await bcrypt.hash(password, 12)
    await pool.query(`
      INSERT INTO app_users (username, password_hash, role)
      VALUES ($1, $2, 'admin')
    `, [username, passwordHash])

    console.log('Admin account created.')
  } finally {
    input.close()
    await pool.end()
  }
}

createAdmin().catch((error) => {
  console.error('Could not create admin account:', error.message)
  process.exitCode = 1
})