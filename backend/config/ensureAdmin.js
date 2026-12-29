const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");

async function ensureAdmin() {
  const primaryEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const additionalEmails = (process.env.ADMIN_ADDITIONAL_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const password = process.env.ADMIN_PASSWORD;

  if (!primaryEmail) {
    throw new Error("Missing ADMIN_EMAIL in environment");
  }
  if (!process.env.JWT_SECRET) {
    throw new Error("Missing JWT_SECRET in environment");
  }

  const emails = [...new Set([primaryEmail, ...additionalEmails])];
  for (const email of emails) {
    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) {
      console.log("Admin account already exists:", email);
      continue;
    }
    if (!password) {
      throw new Error(`Missing ADMIN_PASSWORD in environment to create admin: ${email}`);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    try {
      await Admin.create({ email, passwordHash, name: "Photographer Admin" });
      console.log("Initial admin account created:", email);
    } catch (err) {
      if (err.code === 11000 && (err.keyPattern?.email || err.keyValue?.email)) {
        console.log("Admin account already exists:", email);
        continue;
      }
      throw err;
    }
  }
}

module.exports = ensureAdmin;
