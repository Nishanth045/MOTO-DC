import crypto from 'node:crypto'

export async function hashPassword(plainText) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(plainText), salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export async function comparePassword(plainText, storedHash) {
  if (!plainText || !storedHash) return false
  const [salt, digest] = String(storedHash).split(':')
  if (!salt || !digest) return false
  try {
    const expected = Buffer.from(digest, 'hex')
    const actual = crypto.scryptSync(String(plainText), salt, 64)
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}
