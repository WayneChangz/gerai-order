// Kunci anon untuk ujian tempatan sahaja.
import { createHmac } from 'node:crypto';
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const h = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ role: 'anon', iss: 'local', exp: 4102444800 })}`;
console.log(`${h}.${createHmac('sha256', 'local-dev-jwt-secret-at-least-32-characters-long').update(h).digest('base64url')}`);
