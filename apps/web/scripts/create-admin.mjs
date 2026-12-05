// Usage: node scripts/create-admin.mjs <email> "<Full Name>" <out-sql-file> <out-credentials-file>
// Generates a strong password, writes the upsert SQL (hash only) and saves the password to a local, gitignored file.
import { webcrypto as crypto, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";

const [email, fullName, sqlFile, credFile] = process.argv.slice(2);
if (!email || !fullName || !sqlFile || !credFile) throw new Error("usage: create-admin.mjs <email> <name> <sql> <creds>");

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const password = [...crypto.getRandomValues(new Uint8Array(20))].map((b) => alphabet[b % alphabet.length]).join("");
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
const b64 = (u) => Buffer.from(u).toString("base64");
const hash = `pbkdf2$100000$${b64(salt)}$${b64(new Uint8Array(bits))}`;
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const norm = q(email.toUpperCase());

writeFileSync(
  sqlFile,
  `INSERT INTO users (id, email, email_norm, full_name, password_hash, role, created_at) VALUES ` +
    `(${q(randomUUID())}, ${q(email)}, ${norm}, ${q(fullName)}, ${q(hash)}, 'SuperAdmin', ${q(new Date().toISOString())}) ` +
    `ON CONFLICT(email_norm) DO UPDATE SET password_hash = excluded.password_hash, role = 'SuperAdmin', is_active = 1;\n` +
    `UPDATE refresh_tokens SET revoked_at = ${q(new Date().toISOString())} WHERE user_id = (SELECT id FROM users WHERE email_norm = ${norm}) AND revoked_at IS NULL;\n`
);
writeFileSync(credFile, `RG Gadget admin login\nURL: /admin/login\nEmail: ${email}\nPassword: ${password}\n`, { mode: 0o600 });
console.log("Admin SQL and credentials file written.");
