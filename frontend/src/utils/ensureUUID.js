import { v4 as uuidv4 } from "uuid";

export function ensureUUID(id) {
  const uuidRegex = /^[0-9a-fA-F-]{36}$/;
  return typeof id === "string" && uuidRegex.test(id) ? id : uuidv4();
}

export default ensureUUID;
