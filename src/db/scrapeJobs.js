"use strict";

const { scrapeJobs, newId, toApi } = require("./client");

async function createJob({ conversationId = null, sources = [], keywords = [] }) {
  const now = new Date();
  const doc = { _id: newId(), conversationId, status: "started", sources, keywords, leadIds: [], output: null, error: null, createdAt: now, updatedAt: now };
  await scrapeJobs().insertOne(doc);
  return toApi(doc);
}

async function updateJob(id, patch) {
  await scrapeJobs().updateOne({ _id: id }, { $set: { ...patch, updatedAt: new Date() } });
}

/** Latest 20 jobs, without the bulky `output` log. */
async function listJobs({ conversationId } = {}) {
  const filter = conversationId ? { conversationId } : {};
  return toApi(await scrapeJobs().find(filter, { projection: { output: 0 } }).sort({ createdAt: -1 }).limit(20).toArray());
}

async function getJob(id) {
  return toApi(await scrapeJobs().findOne({ _id: id }));
}

module.exports = { createJob, updateJob, listJobs, getJob };
