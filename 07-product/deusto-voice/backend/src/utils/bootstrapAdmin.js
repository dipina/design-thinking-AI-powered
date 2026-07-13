import bcrypt from "bcryptjs";
import { pool } from "../db.js";

export async function bootstrapAdmin() {
  const email = process.env.ADMIN_DEFAULT_EMAIL || "admin@deusto.es";
  const password = process.env.ADMIN_DEFAULT_PASSWORD || "ChangeMe123!";

  const { rows } = await pool.query("SELECT id FROM admins WHERE email = $1", [email]);
  if (rows.length > 0) {
    console.log(`[bootstrap] admin ${email} already exists`);
    return;
  }

  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO admins (email, password_hash, display_name, team, role)
     VALUES ($1, $2, $3, $4, 'superadmin')`,
    [email, hash, "Deusto Voice Admin", "Student Services Department"]
  );
  console.log(`[bootstrap] created default admin account: ${email}`);
  if (password === "ChangeMe123!") {
    console.log("[bootstrap] WARNING: using default admin password — change ADMIN_DEFAULT_PASSWORD in .env");
  }
}
