import { corsHeaders, jsonResponse } from '../_shared.mjs';
import { handleTalkPreflight, resolveTalkEnv } from '../_talk-shared.mjs';

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function GET() {
  const result = await handleTalkPreflight(resolveTalkEnv());
  return jsonResponse(result.payload, result.status);
}

export async function POST() {
  const result = await handleTalkPreflight(resolveTalkEnv());
  return jsonResponse(result.payload, result.status);
}
