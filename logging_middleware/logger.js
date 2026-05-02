const axios = require("axios");
require("dotenv").config();

const ALLOWED_STACKS = new Set(["backend", "frontend"]);
const ALLOWED_LEVELS = new Set(["debug", "info", "warn", "error", "fatal"]);
const ALLOWED_PACKAGES = new Set([
  "api",
  "auth",
  "cache",
  "config",
  "controller",
  "db",
  "handler",
  "middleware",
  "queue",
  "repository",
  "route",
  "service",
  "shared",
  "utils",
  "backend",
  "frontend",
]);

const BASE_URL = process.env.BASE_URL;
const TOKEN = process.env.TOKEN || process.env.AUTH_TOKEN;
const LOG_ENDPOINT = "/evaluation-service/logs";

function validateLogInput(stack, level, packageName, message) {
  if (!ALLOWED_STACKS.has(stack)) {
    throw new Error(`Invalid log stack: ${stack}`);
  }

  if (!ALLOWED_LEVELS.has(level)) {
    throw new Error(`Invalid log level: ${level}`);
  }

  if (!ALLOWED_PACKAGES.has(packageName)) {
    throw new Error(`Invalid log package: ${packageName}`);
  }

  if (typeof message !== "string" || message.trim().length === 0) {
    throw new Error("Log message must be a non-empty string");
  }
}

async function Log(stack, level, packageName, message) {
  try {
    validateLogInput(stack, level, packageName, message);
  } catch (error) {
    console.error("[log validation failed]", error.message);
    return null;
  }

  if (!BASE_URL || !TOKEN || TOKEN === "replace_with_evaluation_token") {
    console.warn(`[log skipped] ${level}/${packageName}: ${message}`);
    return null;
  }

  try {
    const response = await axios.post(
      `${BASE_URL}${LOG_ENDPOINT}`,
      {
        stack,
        level,
        package: packageName,
        message,
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Content-Type": "application/json",
        },
        timeout: 8000,
      },
    );

    return response.data;
  } catch (error) {
    const detail = error.response?.data || error.message;
    console.error("[log failed]", detail);
    return null;
  }
}

module.exports = {
  Log,
};
