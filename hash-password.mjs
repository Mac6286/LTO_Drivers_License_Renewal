import { createInterface } from 'node:readline/promises';
import { hashPassword } from './credentials.mjs';

if (process.stdin.isTTY) {
  console.error('Pipe a password into this command. See README.md for an example that masks typing.');
  process.exitCode = 1;
} else {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  let password = '';
  for await (const line of lines) {
    password = line;
    break;
  }
  if (password.length < 12 || password.length > 256) {
    console.error('Choose a password between 12 and 256 characters.');
    process.exitCode = 1;
  } else {
    console.log(await hashPassword(password));
  }
}
