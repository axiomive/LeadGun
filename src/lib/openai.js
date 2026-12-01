"use strict";

const { OpenAI } = require("openai");
const { llm } = require("../config");

// OpenAI SDK client pointed at whichever OpenAI-compatible provider .env names.
const model = llm.model;
let client = null;

function getOpenAI() {
  if (!client) client = new OpenAI({ apiKey: llm.apiKey, baseURL: llm.baseUrl });
  return client;
}

function hasOpenAI() {
  return Boolean(llm.apiKey);
}

module.exports = { getOpenAI, hasOpenAI, model };
