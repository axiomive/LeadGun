"use strict";

const { getDb } = require("./client");

// Mirrors the @@index / @unique entries of the former Prisma schema.
const INDEXES = {
  users: [{ key: { email: 1 }, unique: true, partialFilterExpression: { email: { $type: "string" } } }],
  leads: [
    { key: { postUrl: 1 }, unique: true },
    { key: { platform: 1 } },
    { key: { status: 1 } },
    { key: { discoveredAt: 1 } },
    { key: { leadScore: 1 } },
    { key: { isSaved: 1 } },
    { key: { createdAt: 1 } },
  ],
  chatConversations: [{ key: { userId: 1 } }, { key: { createdAt: 1 } }],
  chatMessages: [{ key: { conversationId: 1 } }, { key: { createdAt: 1 } }],
  leadActivities: [{ key: { leadId: 1 } }, { key: { createdAt: 1 } }],
  outreach: [{ key: { leadId: 1 } }, { key: { status: 1 } }, { key: { createdAt: 1 } }],
  scrapeJobs: [{ key: { conversationId: 1 } }, { key: { createdAt: 1 } }],
};

async function ensureIndexes() {
  const db = getDb();
  await Promise.all(Object.entries(INDEXES).map(([name, specs]) => db.collection(name).createIndexes(specs)));
}

module.exports = { ensureIndexes };
