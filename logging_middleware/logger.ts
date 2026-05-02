import axios from "axios";
import { loggingConfig } from "./config";
import type { LogLevel, LogPackage, LogRequestBody, LogResponse, Stack } from "./types";

export async function Log(
  stack: Stack,
  level: LogLevel,
  logPackage: LogPackage,
  message: string,
): Promise<LogResponse | null> {
  if (!loggingConfig.baseUrl || !loggingConfig.authToken) {
    console.warn("Logging skipped: BASE_URL or AUTH_TOKEN is not configured.");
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
    if (axios.isAxiosError(error)) {
      console.error("Logging failed:", error.response?.data ?? error.message);
    } else {
      console.error("Logging failed:", error);
    }

    return null;
  }
}
