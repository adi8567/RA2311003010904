import axios from "axios";
import { loggingConfig } from "./config";
import type { LogLevel, LogPackage, LogRequestBody, LogResponse, Stack } from "./types";

export async function Log(
  stack: Stack,
  level: LogLevel,
  logPackage: LogPackage,
  message: string,
): Promise<LogResponse | null> {
  if (
    !loggingConfig.baseUrl ||
    !loggingConfig.authToken ||
    loggingConfig.authToken === "replace_with_evaluation_token"
  ) {
    console.warn(`[log skipped] ${level}/${logPackage}: ${message}`);
    return null;
  }

  const body: LogRequestBody = {
    stack,
    level,
    package: logPackage,
    message,
  };

  try {
    const response = await axios.post<LogResponse>(
      `${loggingConfig.baseUrl}${loggingConfig.endpoint}`,
      body,
      {
        headers: {
          Authorization: `Bearer ${loggingConfig.authToken}`,
          "Content-Type": "application/json",
        },
        timeout: loggingConfig.timeoutMs,
      },
    );

    return response.data;
  } catch (error) {
    const details = axios.isAxiosError(error) ? error.response?.data ?? error.message : error;
    console.error(`[log failed] ${level}/${logPackage}:`, details);
    return null;
  }
}
