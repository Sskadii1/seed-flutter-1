import { corsHeaders, jsonResponse } from '../_shared.mjs';
import { buildTalkHealthPayload, resolveTalkEnv } from '../_talk-shared.mjs';

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function GET() {
  const envConfig = resolveTalkEnv();
  const authRequired = Boolean((process.env.SEED_GATEWAY_TOKEN ?? '').trim());
  return jsonResponse(buildTalkHealthPayload(envConfig, authRequired));
}
