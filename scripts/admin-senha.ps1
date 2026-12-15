#requires -Version 7.0
<#
  Define a senha do painel admin sem exibi-la no terminal nem no chat.
  Gera ADMIN_PASSWORD_HASH (argon2) e, se faltar, ADMIN_SESSION_SECRET.
  Uso: pwsh -File scripts/admin-senha.ps1
#>
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $raiz '.env.local'
if (-not (Test-Path -LiteralPath $envPath)) { throw ".env.local nao encontrado em $envPath" }

$segura = Read-Host -AsSecureString 'Senha do painel admin (min. 12 caracteres)'
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($segura)
try {
  $senha = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ([string]::IsNullOrWhiteSpace($senha) -or $senha.Length -lt 12) {
  throw 'A senha precisa ter pelo menos 12 caracteres.'
}
if ($senha -eq 'LaudoPreview2026!') {
  throw 'Nao reutilize a senha do preview.'
}

$hash = $senha | node -e "const argon2=require('argon2');let d='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>d+=c);process.stdin.on('end',async()=>{try{process.stdout.write(await argon2.hash(d.replace(/\r?\n$/,'')))}catch(e){console.error(e);process.exit(1)}})"
$senha = $null
if ([string]::IsNullOrWhiteSpace($hash)) { throw 'Falha ao gerar o hash argon2.' }

$conteudo = [IO.File]::ReadAllText($envPath)
$segredo = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLowerInvariant()

function Definir-Linha([string]$texto, [string]$chave, [string]$valor) {
  $linha = "$chave=$valor"
  if ($texto -match "(?m)^\s*$([regex]::Escape($chave))\s*=.*$") {
    return [regex]::Replace($texto, "(?m)^\s*$([regex]::Escape($chave))\s*=.*$", $linha)
  }
  $separador = if ($texto.EndsWith("`n")) { '' } else { "`n" }
  return $texto + $separador + $linha + "`n"
}

$hashB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($hash)).TrimEnd('=').Replace('+','-').Replace('/','_')
$conteudo = Definir-Linha $conteudo 'ADMIN_PASSWORD_HASH_B64' $hashB64
$conteudo = Definir-Linha $conteudo 'ADMIN_PASSWORD_HASH' ''
if ($conteudo -notmatch '(?m)^\s*ADMIN_SESSION_SECRET\s*=') {
  $conteudo = Definir-Linha $conteudo 'ADMIN_SESSION_SECRET' $segredo
}
[IO.File]::WriteAllText($envPath, $conteudo, (New-Object System.Text.UTF8Encoding($false)))
Write-Output 'Senha definida: ADMIN_PASSWORD_HASH_B64 gravado em .env.local (sem exibir a senha).'
if ($conteudo -match '(?m)^\s*ADMIN_SESSION_SECRET\s*=') { Write-Output 'ADMIN_SESSION_SECRET presente.' }
