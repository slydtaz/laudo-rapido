#requires -Version 7.0
<#
  Gera um link de entrada avulso para o login do admin (15 min).
  Útil se o card da home não aparecer na conta local. Não autentica:
  o painel continua exigindo Google + GitHub + senha.
#>
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $raiz '.env.local'
if (-not (Test-Path -LiteralPath $envPath)) { throw '.env.local não encontrado' }

$linha = Get-Content -LiteralPath $envPath | Where-Object { $_ -match '^ADMIN_SESSION_SECRET=' } | Select-Object -First 1
if (-not $linha) { throw 'ADMIN_SESSION_SECRET ausente' }
$segredo = $linha.Substring('ADMIN_SESSION_SECRET='.Length).Trim()
if ($segredo.Length -lt 32) { throw 'ADMIN_SESSION_SECRET curto' }

$payload = @{
  tipo = 'entrada-admin'
  sub  = 'bootstrap'
  exp  = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 900
} | ConvertTo-Json -Compress

$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload)).TrimEnd('=').Replace('+','-').Replace('/','_')
$hmac = [Security.Cryptography.HMACSHA256]::new([Text.Encoding]::UTF8.GetBytes($segredo))
try {
  $assinatura = [Convert]::ToBase64String($hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes($b64))).TrimEnd('=').Replace('+','-').Replace('/','_')
} finally {
  $hmac.Dispose()
}

$base = 'http://localhost:3100'
Write-Output "$base/admin/login?acesso=$b64.$assinatura"
Write-Output 'Link válido por 15 minutos. O login do painel continua exigindo Google + GitHub + senha.'
