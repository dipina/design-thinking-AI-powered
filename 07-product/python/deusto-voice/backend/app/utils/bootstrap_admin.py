import bcrypt

from app.config import ADMIN_DEFAULT_EMAIL, ADMIN_DEFAULT_PASSWORD
from app.db import get_pool


async def bootstrap_admin() -> None:
    pool = get_pool()
    existing = await pool.fetchrow("SELECT id FROM admins WHERE email = $1", ADMIN_DEFAULT_EMAIL)
    if existing:
        print(f"[bootstrap] admin {ADMIN_DEFAULT_EMAIL} already exists")
        return

    password_hash = bcrypt.hashpw(ADMIN_DEFAULT_PASSWORD.encode(), bcrypt.gensalt()).decode()
    await pool.execute(
        """INSERT INTO admins (email, password_hash, display_name, team, role)
           VALUES ($1, $2, $3, $4, 'superadmin')""",
        ADMIN_DEFAULT_EMAIL, password_hash, "Deusto Voice Admin", "Student Services Department",
    )
    print(f"[bootstrap] created default admin account: {ADMIN_DEFAULT_EMAIL}")
    if ADMIN_DEFAULT_PASSWORD == "ChangeMe123!":
        print("[bootstrap] WARNING: using default admin password — change ADMIN_DEFAULT_PASSWORD in .env")
