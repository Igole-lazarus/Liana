const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const ensureAdmin = require("./config/ensureAdmin");

async function run() {
  await connectDB();
  try {
    await ensureAdmin();
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("Admin initialization failed:", err.message);
  process.exitCode = 1;
});
