"""Set or reset a SpendWise password from the command line.

Use this for accounts created before password auth existed (their
``password_hash`` is empty, so they cannot log in).

Usage:
    python set_password.py <username> <new_password>
"""

import argparse
import getpass
import sys

from database import SessionLocal
import models
from security import hash_password


def main() -> int:
    parser = argparse.ArgumentParser(description="Set a SpendWise account password")
    parser.add_argument("username", help="Account username (case-insensitive)")
    parser.add_argument("password", nargs="?", help="New password (prompted if omitted)")
    args = parser.parse_args()

    password = args.password or getpass.getpass("New password: ")
    if len(password) < 8:
        print("Password must be at least 8 characters", file=sys.stderr)
        return 1

    db = SessionLocal()
    try:
        username = args.username.strip().lower()
        user = db.query(models.User).filter(models.User.username == username).first()
        if not user:
            print(f"No account found for '{username}'", file=sys.stderr)
            return 1
        user.password_hash = hash_password(password)
        db.commit()
        print(f"Password updated for '{username}' (id={user.id})")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
