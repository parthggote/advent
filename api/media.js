import { handleMediaRequest } from "../lib/handlers.mjs";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(request, response) {
  return handleMediaRequest(request, response);
}

