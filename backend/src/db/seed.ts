import bcrypt from "bcryptjs";
import { execute, select } from "./mysql.js";
import { config } from "../config.js";

/**
 * Idempotent admin seed from SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD
 * (loaded from .env.local). Creates the superadmin only when that email is missing.
 */
export async function seedDatabase(): Promise<void> {
  const email = config.superadminEmail.trim().toLowerCase();
  const password = config.superadminPassword;

  if (!email || !password) {
    console.warn("[Seed] SUPERADMIN_EMAIL or SUPERADMIN_PASSWORD is missing; skipping admin seed.");
    return;
  }

  const existing = await select<{ id: number }>("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
  if (existing.length) {
    console.log(`[Seed] Superadmin already exists (${email}); skipping.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await execute(
    "INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'superadmin')",
    [email, passwordHash]
  );
  console.log(`[Seed] Superadmin created from env (${email})`);
}
