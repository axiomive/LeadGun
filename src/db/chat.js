"use strict";

const { users, chatConversations, chatMessages, newId, toApi } = require("./client");

const userId = () => process.env.APP_USER_ID || "default-user";

/** Make sure the single app user exists; returns its id. */
async function ensureUser() {
  const id = userId();
  const now = new Date();
  await users().updateOne(
    { _id: id },
    { $setOnInsert: { email: null, name: "LeadGun User", createdAt: now, updatedAt: now } },
    { upsert: true }
  );
  return id;
}

/** Conversations for the user, most recently active first, each with its latest message. */
async function listConversations(ownerId) {
  const rows = await chatConversations().aggregate([
    { $match: { userId: ownerId } },
    { $sort: { updatedAt: -1 } },
    { $lookup: { from: "chatMessages", localField: "_id", foreignField: "conversationId", as: "messages", pipeline: [{ $sort: { createdAt: -1 } }, { $limit: 1 }] } },
  ]).toArray();
  return rows.map((c) => ({ ...toApi(c), messages: toApi(c.messages) }));
}

/** Reuse the conversation when it exists, otherwise start one titled after the first message. */
async function getOrCreateConversation(id, ownerId, title) {
  if (id && (await chatConversations().countDocuments({ _id: id }, { limit: 1 }))) return id;
  const now = new Date();
  const doc = { _id: newId(), userId: ownerId, title, createdAt: now, updatedAt: now };
  await chatConversations().insertOne(doc);
  return doc._id;
}

async function addMessage(conversationId, role, content) {
  const doc = { _id: newId(), conversationId, role, content, createdAt: new Date() };
  await chatMessages().insertOne(doc);
  return toApi(doc);
}

async function listMessages(conversationId) {
  return toApi(await chatMessages().find({ conversationId }).sort({ createdAt: 1 }).toArray());
}

async function getConversation(id) {
  const conversation = await chatConversations().findOne({ _id: id });
  if (!conversation) return null;
  return { ...toApi(conversation), messages: await listMessages(id) };
}

const touchConversation = (id) => chatConversations().updateOne({ _id: id }, { $set: { updatedAt: new Date() } });

module.exports = { ensureUser, listConversations, getOrCreateConversation, addMessage, listMessages, getConversation, touchConversation };
