export type Stack = "backend" | "frontend";

export type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";

export type LogPackage =
  | "api"
  | "auth"
  | "cache"
  | "config"
  | "controller"
  | "db"
  | "domain"
  | "handler"
  | "middleware"
  | "queue"
  | "repository"
  | "route"
  | "service"
  | "shared"
  | "stage"
  | "utils"
  | "component"
  | "hook"
  | "page"
  | "state"
  | "style";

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
