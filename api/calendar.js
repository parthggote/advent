import { handleCalendarRequest } from "../lib/handlers.mjs";

export default async function handler(request, response) {
  return handleCalendarRequest(request, response);
}

