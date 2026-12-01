"use strict";

const { leads, leadActivities, outreach, newId, toApi } = require("./client");

// Every Lead field, so inserted documents (and API responses) always carry the same keys.
const LEAD_DEFAULTS = {
  externalId: null, name: null, username: null, profileUrl: null, platform: null, company: null,
  title: null, jobTitle: null, postContent: null, postUrl: null, postedAt: null, discoveredAt: null,
  leadScore: null, status: "new", isSaved: false, isArchived: false, intentType: null, grade: null,
  heuristicScore: null, capabilities: [], budget: null, reasoning: null, source: null, query: null,
  upvotes: 0, comments: 0, clientLocation: null, skills: [], proposals: null, jobType: null,
  experienceLevel: null, duration: null, isWarm: false, classifiedBy: null, ageMs: null, ageDays: null,
  ageLabel: null, isFresh: null, isHealthy: null, freshness: null,
};

const ALL_Q_FIELDS = ["title", "postContent", "username", "name", "company", "clientLocation", "capabilities"];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Build a Mongo filter for leads.
 * params: { platform, status, saved, contacted, minScore, maxScore, dateFrom, dateTo, q, freshness, archived }
 * archived: "true" = only archived, "all" = no filter, anything else = hide archived.
 * qFields: text fields `q` searches; "capabilities" is an exact array-element match.
 */
function buildLeadFilter(params = {}, { qFields = ALL_Q_FIELDS } = {}) {
  let filter = {};
  if (params.archived === "true") filter.isArchived = true;
  else if (params.archived !== "all") filter.isArchived = false;
  if (params.platform) filter.platform = params.platform;
  if (params.status) filter.status = params.status;
  if (params.saved === true) filter.isSaved = true;
  if (params.saved === false) filter.isSaved = false;
  if (params.contacted === true) filter.status = { $in: ["contacted", "replied", "interested"] };
  if (params.contacted === false) filter.status = { $in: ["new", "saved"] };
  if (params.minScore) filter.leadScore = { ...filter.leadScore, $gte: params.minScore };
  if (params.maxScore) filter.leadScore = { ...filter.leadScore, $lte: params.maxScore };
  if (params.dateFrom || params.dateTo) {
    filter.discoveredAt = {};
    if (params.dateFrom) filter.discoveredAt.$gte = new Date(params.dateFrom);
    if (params.dateTo) filter.discoveredAt.$lte = new Date(params.dateTo);
  }
  if (params.q) {
    const re = new RegExp(escapeRegex(params.q), "i");
    filter.$or = qFields.map((field) => (field === "capabilities" ? { capabilities: params.q } : { [field]: re }));
  }
  const freshness = String(params.freshness || "").trim().toLowerCase();
  if (freshness === "fresh") filter.isHealthy = true;
  else if (freshness === "aging") filter = { $and: [filter, { isFresh: true }, { isHealthy: false }] };
  else if (freshness === "stale") filter.isFresh = false;
  return filter;
}

async function findLeads(filter, { sort = { discoveredAt: -1 }, skip = 0, limit = 0 } = {}) {
  return toApi(await leads().find(filter).sort(sort).skip(skip).limit(limit).toArray());
}

const countLeads = (filter = {}) => leads().countDocuments(filter);

/** Leads in the order of `ids`; missing ids are dropped. */
async function findLeadsByIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const byId = new Map((await findLeads({ _id: { $in: ids } }, { sort: {} })).map((l) => [l.id, l]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

async function findLead(id) {
  return toApi(await leads().findOne({ _id: id }));
}

async function getLeadWithHistory({ id, postUrl }) {
  const filter = id ? { _id: id } : postUrl ? { postUrl } : null;
  const lead = filter && (await leads().findOne(filter));
  if (!lead) return null;
  const [activities, outreachItems] = await Promise.all([
    leadActivities().find({ leadId: lead._id }).sort({ createdAt: -1 }).toArray(),
    outreach().find({ leadId: lead._id }).sort({ createdAt: -1 }).toArray(),
  ]);
  return { ...toApi(lead), activities: toApi(activities), outreach: toApi(outreachItems) };
}

async function insertActivity(leadId, activityType, description) {
  const doc = { _id: newId(), leadId, activityType, description, createdAt: new Date() };
  await leadActivities().insertOne(doc);
  return toApi(doc);
}

async function addActivity(leadId, activityType, description = null) {
  // Stands in for the old foreign key: never write activity for a missing lead.
  if (!(await leads().countDocuments({ _id: leadId }, { limit: 1 }))) throw new Error(`lead not found: ${leadId}`);
  return insertActivity(leadId, activityType, description);
}

/** Upsert a normalized lead by postUrl; re-ingest keeps the user's status/saved/archived. */
async function ingestLead(normalized) {
  const now = new Date();
  const existing = await leads().findOne({ postUrl: normalized.postUrl }, { projection: { _id: 1 } });
  if (existing) {
    const { status, isSaved, isArchived, ...fields } = normalized;
    await leads().updateOne({ _id: existing._id }, { $set: { ...fields, updatedAt: now } });
    return { inserted: false };
  }
  const doc = { ...LEAD_DEFAULTS, ...normalized, _id: newId(), discoveredAt: normalized.discoveredAt || now, createdAt: now, updatedAt: now };
  await leads().insertOne(doc);
  await insertActivity(doc._id, "discovered", `Discovered from ${doc.platform}${doc.source ? ` (${doc.source})` : ""}`);
  return { inserted: true };
}

/** Set status/isSaved/isArchived; a status change is logged as activity. Returns the lead or null. */
async function updateLead(id, patch) {
  const lead = await leads().findOneAndUpdate({ _id: id }, { $set: { ...patch, updatedAt: new Date() } }, { returnDocument: "after" });
  if (!lead) return null;
  if (patch.status) await addActivity(id, "status_change", `Status changed to ${patch.status}`);
  return toApi(lead);
}

/** Activity feed, newest first; withLead attaches { platform, username, title } to each activity. */
async function listActivity({ leadId, limit = 0, withLead = false } = {}) {
  const pipeline = [{ $match: leadId ? { leadId } : {} }, { $sort: { createdAt: -1 } }];
  if (limit) pipeline.push({ $limit: limit });
  if (withLead) {
    pipeline.push(
      { $lookup: { from: "leads", localField: "leadId", foreignField: "_id", as: "lead", pipeline: [{ $project: { _id: 0, platform: 1, username: 1, title: 1 } }] } },
      { $set: { lead: { $first: "$lead" } } }
    );
  }
  return toApi(await leadActivities().aggregate(pipeline).toArray());
}

async function addOutreach({ leadId, platform, messageContent, direction = "outbound", status = "draft", sentAt = null, repliedAt = null }) {
  const doc = { _id: newId(), leadId, platform, messageContent, direction, status, sentAt, repliedAt, createdAt: new Date() };
  await outreach().insertOne(doc);
  return toApi(doc);
}

async function listOutreach(leadId) {
  return toApi(await outreach().find({ leadId }).sort({ createdAt: -1 }).toArray());
}

/** Store an AI reply as an outreach draft and log it. */
async function addDraft(lead, draft) {
  const item = await addOutreach({ leadId: lead.id, platform: lead.platform, messageContent: draft });
  await addActivity(lead.id, "draft", "AI reply draft generated");
  return item;
}

async function countBy(field) {
  const rows = await leads().aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]).toArray();
  return rows.map((r) => ({ [field]: r._id, count: r.count }));
}

async function getLeadStats() {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [total, today, week, uncontacted, saved, replied, interested, outreachCount, byPlatform, byStatus] = await Promise.all([
    countLeads(),
    countLeads({ discoveredAt: { $gte: startToday } }),
    countLeads({ discoveredAt: { $gte: weekAgo } }),
    countLeads({ status: { $in: ["new", "saved"] } }),
    countLeads({ isSaved: true }),
    countLeads({ status: "replied" }),
    countLeads({ status: "interested" }),
    outreach().countDocuments(),
    countBy("platform"),
    countBy("status"),
  ]);
  return { total, today, week, uncontacted, saved, replied, interested, outreachCount, byPlatform, byStatus };
}

module.exports = {
  listActivity,
  addOutreach,
  listOutreach,
  addDraft,
  getLeadStats,
  buildLeadFilter,
  findLeads,
  countLeads,
  findLeadsByIds,
  findLead,
  getLeadWithHistory,
  addActivity,
  ingestLead,
  updateLead,
};
