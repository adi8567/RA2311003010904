import dotenv from "dotenv";

dotenv.config();

export const loggingConfig = {
  baseUrl: process.env.BASE_URL ?? "",
  authToken: process.env.AUTH_TOKEN ?? "",
  endpoint: "/evaluation-service/logs",
  timeoutMs: 8000,
};
