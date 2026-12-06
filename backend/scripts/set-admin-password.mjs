import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const password = process.argv[2]
if (!password || password.length < 12) {
  console.error('Usage: node scripts/set-admin-password.mjs "<NewStrongPasswordMin12Chars>"')
  process.exit(1)
}

const salt = crypto.randomBytes(16).toString('hex')
const digest = crypto.scryptSync(password, salt, 64).toString('hex')
const hashValue = `${salt}:${digest}`

const envPath = path.resolve('backend', '.env')
const targetPath = fs.existsSync(envPath) ? envPath : path.resolve('.env')
let lines = fs.existsSync(targetPath) ? fs.readFileSync(targetPath, 'utf8').split(/\r?\n/) : []

lines = lines.filter((line) => !line.startsWith('ADMIN_PASSWORD=') && !line.startsWith('ADMIN_PASSWORD_HASH='))
lines.push(`ADMIN_PASSWORD_HASH=${hashValue}`)
fs.writeFileSync(targetPath, `${lines.filter(Boolean).join('\n')}\n`, 'utf8')
console.log('Updated ADMIN_PASSWORD_HASH safely without storing plaintext password.')

