import { corsHeaders, jsonResponse, readBoundedJson, verifyOptionalBearer } from '../_shared.mjs';
import { handleTalkPedagogy, resolveTalkEnv } from '../_talk-shared.mjs';

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(req) {
  if (!verifyOptionalBearer(req)) {
    return jsonResponse({ error: 'UNAUTHORIZED', actions: [] }, 401);
  }
  let body;
  try {
    body = await readBoundedJson(req);
  } catch (err) {
    return jsonResponse({ error: err?.message || 'Invalid JSON', actions: [] }, err?.status || 400);
  }
  const result = await handleTalkPedagogy(body, resolveTalkEnv());
  return jsonResponse(result.payload, result.status);
}
