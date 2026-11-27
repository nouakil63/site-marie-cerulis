import { makeAuth } from "./auth-config.mjs";
import { getPool } from "./postgres.mjs";

let instance: ReturnType<typeof makeAuth>;
export function getAuth() { return instance ??= makeAuth(getPool()); }
