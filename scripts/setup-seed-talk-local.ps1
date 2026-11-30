# Secure local one-time Gemini 3.8 Live configuration for SEED Talk V3
# Uses masked Read-Host -AsSecureString so credentials are never saved in command history.
# Preserves existing DEEPSEEK_API_KEY and Wonder Board settings in .env.local.

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $RepoRoot '.env.local'
$GatewayUrl = 'http://127.0.0.1:8787'

Write-Host '=== SEED Talk V3 — Secure Local Gemini 3.8 Live Setup ===' -ForegroundColor Green
Write-Host 'Key se duoc luu vao .env.local (da gitignore), khong in ra man hinh.'

$secKey = Read-Host -Prompt 'Nhap GEMINI_API_KEY (an ky tu)' -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKey)
try {
  $plainKey = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr).Trim()
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ([string]::IsNullOrWhiteSpace($plainKey) -or $plainKey.Length -lt 12) {
  Write-Error 'GEMINI_API_KEY khong hop le.'
  exit 1
}

# Verify key live against Gemini 3.8 Live model endpoint before writing
$modelId = 'gemini-3.8-live'
try {
  $resp = Invoke-WebRequest -UseBasicParsing -Method Get `
    -Uri "https://generativelanguage.googleapis.com/v1beta/models/$modelId" `
    -Headers @{ 'x-goog-api-key' = $plainKey } `
    -TimeoutSec 12
  Write-Host "PREFLIGHT: MODEL_AVAILABLE ($modelId, HTTP $($resp.StatusCode))" -ForegroundColor Green
} catch {
  $statusCode = $_.Exception.Response.StatusCode.value__
  if ($statusCode -eq 401) {
    Write-Error 'PREFLIGHT: AUTHENTICATION_FAILED (HTTP 401)'
  } elseif ($statusCode -eq 403 -or $statusCode -eq 404) {
    Write-Error "PREFLIGHT: MODEL_ACCESS_BLOCKED ($modelId, HTTP $statusCode)"
  } elseif ($statusCode -eq 429) {
    Write-Error 'PREFLIGHT: QUOTA_EXHAUSTED (HTTP 429)'
  } else {
    Write-Error "PREFLIGHT: FAILED ($($_.Exception.Message))"
  }
  exit 1
}

# Merge into .env.local preserving existing keys (e.g. DEEPSEEK_API_KEY)
$map = [ordered]@{}
if (Test-Path $EnvFile) {
  foreach ($line in Get-Content $EnvFile) {
    if ($line -match '^\s*([A-Za-z0-9_]+)\s*=(.*)$') {
      $map[$Matches[1]] = $Matches[2]
    }
  }
}
$map['GEMINI_API_KEY'] = $plainKey
$map['GEMINI_LIVE_MODEL'] = $modelId
$map['SEED_TALK_PROVIDER'] = 'gemini-live'
$plainKey = $null

$lines = $map.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }
Set-Content -Path $EnvFile -Value $lines -Encoding UTF8
Write-Host 'Da cap nhat .env.local thanh cong (giu nguyen cau hinh DeepSeek hien co).' -ForegroundColor Cyan

# Check local gateway status
try {
  $health = Invoke-RestMethod -Uri "$GatewayUrl/api/talk/health" -TimeoutSec 3
  if (-not $health.providers.geminiLive) {
    Write-Host 'Gateway dang chay voi env cu — hay khoi dong lai: node services/ai-gateway/server.mjs' -ForegroundColor Yellow
  } else {
    Write-Host 'Gateway da san sang cho Gemini 3.8 Live!' -ForegroundColor Green
  }
} catch {
  Write-Host 'De chay gateway: node services/ai-gateway/server.mjs' -ForegroundColor Yellow
}
