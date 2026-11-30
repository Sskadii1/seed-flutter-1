import { corsHeaders, jsonResponse, readBoundedJson, verifyOptionalBearer } from '../_shared.mjs';
import { handleTalkPronunciation, resolveTalkEnv } from '../_talk-shared.mjs';

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function POST(req) {
  if (!verifyOptionalBearer(req)) {
    return jsonResponse(
      { status: 'ACOUSTIC_EVIDENCE_UNAVAILABLE', provider: 'none', reason: 'UNAUTHORIZED' },
      401
    );
  }
  let body;
  try {
    body = await readBoundedJson(req);
  } catch (err) {
    return jsonResponse(
      { status: 'ACOUSTIC_EVIDENCE_UNAVAILABLE', provider: 'none', reason: err?.message || 'Invalid JSON' },
      err?.status || 400
    );
  }
  const b64 = typeof body?.audioBase64 === 'string' ? body.audioBase64 : '';
  const audioBytes = b64 ? Buffer.from(b64, 'base64') : null;
  const result = await handleTalkPronunciation(
    audioBytes,
    typeof body?.referenceText === 'string' ? body.referenceText : '',
    resolveTalkEnv()
  );
  return jsonResponse(result.payload, result.status);
}
