import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const settings = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const normalize = value => value.trim().toLowerCase();

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 32, settings);
  return salt.toString('hex') + ':' + hash.toString('hex');
}

export async function verifyPassword(password, storedHash) {
  const [salt, expected] = storedHash.split(':').map(value => Buffer.from(value, 'hex'));
  const given = await derive(password, salt, expected.length, settings);
  return timingSafeEqual(given, expected);
}

export function loadAccount(env) {
  const { RENEWAL_EMAIL, RENEWAL_USERNAME, RENEWAL_PASSWORD_HASH } = env;
  if ([RENEWAL_EMAIL, RENEWAL_USERNAME, RENEWAL_PASSWORD_HASH].every(value => value === undefined)) return null;
  const email = normalize(RENEWAL_EMAIL ?? '');
  const username = normalize(RENEWAL_USERNAME ?? '');
  const storedHash = RENEWAL_PASSWORD_HASH;
  if (!email || !username || email.length > 254 || username.length > 254 || !/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(storedHash ?? '')) {
    throw new Error('Set RENEWAL_EMAIL, RENEWAL_USERNAME, and RENEWAL_PASSWORD_HASH together. Use hash-password.mjs to create the hash.');
  }

  const id = createHash('sha256').update(JSON.stringify([email, username])).digest('hex');

  return { id, email, username, passwordHash: storedHash };
}
