"use strict";

const { MongoClient, ObjectId } = require("mongodb");

let client = null;
let db = null;

async function connect() {
  if (db) return db;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Add your MongoDB Atlas connection string to .env.");
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
  } catch (err) {
    client = null;
    throw new Error(`Could not connect to MongoDB: ${err && err.message ? err.message : err}`);
  }
  db = client.db(process.env.MONGODB_DB || "leadgun");
  return db;
}

function getDb() {
  if (!db) throw new Error("MongoDB not connected; call connect() first.");
  return db;
}

async function close() {
  if (client) await client.close();
  client = null;
  db = null;
}

const collection = (name) => () => getDb().collection(name);

// Public ids stay strings (cuid-like opaque ids), so _id is a hex string rather than an ObjectId.
const newId = () => new ObjectId().toHexString();

// Rename _id -> id so API responses keep the shape Prisma returned.
function toApi(doc) {
  if (Array.isArray(doc)) return doc.map(toApi);
  if (!doc || typeof doc !== "object" || doc instanceof Date) return doc;
  const { _id, ...rest } = doc;
  return _id === undefined ? rest : { id: _id, ...rest };
}

module.exports = {
  connect,
  getDb,
  close,
  newId,
  toApi,
  users: collection("users"),
  leads: collection("leads"),
  leadActivities: collection("leadActivities"),
  outreach: collection("outreach"),
  chatConversations: collection("chatConversations"),
  chatMessages: collection("chatMessages"),
  scrapeJobs: collection("scrapeJobs"),
};
