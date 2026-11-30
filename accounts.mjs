import { randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { hashPassword, loadAccount, verifyPassword } from './credentials.mjs';

export function openAccounts(env) {
  const builtIn = loadAccount(env);
  const defaultPath = fileURLToPath(new URL('.renewal-users.sqlite', import.meta.url));
  const database = new DatabaseSync(env.RENEWAL_DATABASE_PATH ?? defaultPath);
  database.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT NOT NULL UNIQUE,
      email TEXT PRIMARY KEY NOT NULL,
      password_hash TEXT NOT NULL
    ) STRICT;
  `);
  const aliases = new Set(builtIn ? [builtIn.email, builtIn.username] : []);
  const fallbackHash = randomBytes(16).toString('hex') + ':' + randomBytes(32).toString('hex');
  const findAccount = database.prepare('SELECT id, password_hash AS passwordHash FROM accounts WHERE email = ?');
  const addAccount = database.prepare('INSERT INTO accounts (id, email, password_hash) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING');

  return {
    async authenticate(identifier, password) {
      const login = identifier.trim().toLowerCase();
      const account = aliases.has(login) ? builtIn : findAccount.get(login);
      const valid = await verifyPassword(password, account?.passwordHash ?? fallbackHash);
      return account && valid ? { id: account.id } : null;
    },
    async register(email, password) {
      const address = email.trim().toLowerCase();
      const passwordHash = await hashPassword(password);
      if (aliases.has(address)) return null;
      const id = randomUUID();
      return addAccount.run(id, address, passwordHash).changes ? { id } : null;
    },
  };
}
