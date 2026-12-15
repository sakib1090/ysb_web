# Archived: PostgreSQL / Prisma 7 target schema

This was the prototype's planned PostgreSQL schema. It is kept for reference only and is **not used**.

The production backend uses **MongoDB** through the official MongoDB Node.js driver (Prisma ORM 7 has no MongoDB
connector, and Prisma 6.19 is the last line that supports it). Every model here maps to a MongoDB collection —
see `docs/DATABASE.md` for the mapping, validators and indexes, and `apps/web/src/lib/db/` for the code.
