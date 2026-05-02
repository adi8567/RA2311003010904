export type Stack = "backend" | "frontend";

export type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";

export type LogPackage =
  | "cache"
  | "controller"
  | "cron_job"
  | "db"
  | "domain"
  | "handler"
  | "repository"
  | "route"
  | "service"
  | "auth"
  | "config"
  | "middleware"
  | "utils"
  | "component"
  | "hook"
  | "page"
  | "state"
  | "style"
  | "api"
  | "shared";

export interface LogRequestBody {
  stack: Stack;
  level: LogLevel;
  package: LogPackage;
  message: string;
}

export interface LogResponse {
  logID?: string;
  message?: string;
}
