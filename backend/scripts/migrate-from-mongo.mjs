#!/usr/bin/env node
/**
 * One-time copy of NK Constructions data from MongoDB (Atlas) into MySQL/MariaDB.
 *
 *   MONGODB_URI=... MONGODB_DB=nk_construction DATABASE_URL=mysql://... node scripts/migrate-from-mongo.mjs
 *
 * - Needs the `mongodb` and `mysql2` packages (run `npm i --no-save mongodb` in backend/ first).
 * - Safe to run more than once: rows are matched on `mongo_id` (and users on email), so nothing is duplicated.
 * - Existing admin password hashes are copied, so admins keep their current passwords.
 * - Run the API once first (or let this script do it) so the tables exist.
 */
import { MongoClient } from "mongodb";
import mysql from "mysql2/promise";

const { MONGODB_URI, MONGODB_DB = "nk_construction", DATABASE_URL } = process.env;
if (!MONGODB_URI || !DATABASE_URL) {
  console.error("Set MONGODB_URI and DATABASE_URL (and MONGODB_DB if it is not nk_construction).");
  process.exit(1);
}

const toDate = (value) => (value ? new Date(value) : new Date());
const toDateOrNull = (value) => (value ? new Date(value) : null);
const str = (value, max) => (value === undefined || value === null ? null : String(value).slice(0, max));
const bool = (value, fallback = false) => (typeof value === "boolean" ? (value ? 1 : 0) : fallback ? 1 : 0);

const mongo = new MongoClient(MONGODB_URI);
const db = await mysql.createConnection({ uri: DATABASE_URL, timezone: "Z", charset: "utf8mb4" });

try {
  await mongo.connect();
  const source = mongo.db(MONGODB_DB);
  const counts = {};

  // users
  counts.users = 0;
  for await (const u of source.collection("users").find({})) {
    await db.execute(
      `INSERT INTO users (email, password_hash, role, must_change_password, mongo_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role),
         mongo_id = VALUES(mongo_id), updated_at = VALUES(updated_at)`,
      [
        String(u.email).trim().toLowerCase(),
        String(u.passwordHash),
        u.role === "superadmin" ? "superadmin" : "admin",
        bool(u.mustChangePassword),
        String(u._id),
        toDate(u.createdAt),
        toDate(u.updatedAt),
      ]
    );
    counts.users++;
  }

  // products
  counts.products = 0;
  for await (const p of source.collection("products").find({})) {
    const slug = str(p.slug || p.id || p._id, 190);
    await db.execute(
      `INSERT INTO products (id, slug, name, brand, brand_logo, category, category_id, short_description, description,
         image, image_alt, gallery, specifications, is_active, is_popular, is_placeholder, verification_note,
         mongo_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE pk = pk`,
      [
        str(p.id || slug, 190),
        slug,
        str(p.name, 255) ?? "",
        str(p.brand, 255),
        str(p.brandLogo, 1000),
        str(p.category, 190) ?? "General",
        str(p.categoryId, 190) ?? "general",
        String(p.shortDescription ?? ""),
        String(p.description ?? ""),
        str(p.image, 1000) ?? "",
        str(p.imageAlt, 500),
        JSON.stringify(Array.isArray(p.gallery) ? p.gallery : []),
        JSON.stringify(p.specifications && typeof p.specifications === "object" ? p.specifications : {}),
        bool(p.isActive, true),
        bool(p.isPopular),
        bool(p.isPlaceholder),
        str(p.verificationNote, 65000),
        String(p._id),
        toDate(p.createdAt),
        toDate(p.updatedAt),
      ]
    );
    counts.products++;
  }

  // blogs
  counts.blogs = 0;
  for await (const b of source.collection("blogs").find({})) {
    await db.execute(
      `INSERT INTO blogs (title, slug, excerpt, content, cover_image, cover_image_alt, meta_title, meta_description,
         status, author_name, published_at, mongo_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = id`,
      [
        str(b.title, 255) ?? "",
        str(b.slug, 190),
        str(b.excerpt, 500) ?? "",
        String(b.content ?? ""),
        str(b.coverImage, 1000),
        str(b.coverImageAlt, 255),
        str(b.metaTitle, 255),
        str(b.metaDescription, 500),
        b.status === "published" ? "published" : "draft",
        str(b.authorName, 120) ?? "NK Constructions",
        toDateOrNull(b.publishedAt),
        String(b._id),
        toDate(b.createdAt),
        toDate(b.updatedAt),
      ]
    );
    counts.blogs++;
  }

  // enquiries
  counts.enquiries = 0;
  for await (const e of source.collection("enquiries").find({})) {
    await db.execute(
      `INSERT INTO enquiries (full_name, phone, email, service_required, project_location, message, mongo_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = id`,
      [
        str(e.fullName, 160) ?? "",
        str(e.phone, 40) ?? "",
        str(e.email, 190) ?? "",
        str(e.serviceRequired, 120) ?? "",
        str(e.projectLocation, 190) ?? "",
        String(e.message ?? ""),
        String(e._id),
        toDate(e.createdAt),
      ]
    );
    counts.enquiries++;
  }

  console.log("Read from MongoDB:", counts);
  for (const table of ["users", "products", "blogs", "enquiries"]) {
    const [[row]] = await db.query(`SELECT COUNT(*) AS n FROM ${table}`);
    console.log(`MySQL ${table}: ${row.n} rows`);
  }
  console.log("MIGRATION_OK");
} finally {
  await mongo.close().catch(() => {});
  await db.end();
}
