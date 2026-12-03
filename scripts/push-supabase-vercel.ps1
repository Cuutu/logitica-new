# Updates Vercel DATABASE_URL to Supabase transaction pooler and deploys prod.
# Usage:
#   $env:SUPABASE_DIRECT = "postgresql://postgres.ref:pass@aws-0-sa-east-1.pooler.supabase.com:5432/postgres"
#   .\scripts\push-supabase-vercel.ps1

$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

function Get-NpxCmd {
  $cmd = Get-Command npx.cmd -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $cmd = Get-Command npx -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  throw "npx not found. Install Node.js."
}

function Invoke-VercelCli {
  param(
    [Parameter(Mandatory)][string[]]$CmdArgs,
    [switch]$AllowFailure
  )

  $npx = Get-NpxCmd
  $argv = @("vercel") + $CmdArgs
  Write-Host "> npx $($argv -join ' ')"

  $out = New-TemporaryFile
  $err = New-TemporaryFile

  try {
    $proc = Start-Process `
      -FilePath $npx `
      -ArgumentList $argv `
      -NoNewWindow `
      -Wait `
      -PassThru `
      -RedirectStandardOutput $out.FullName `
      -RedirectStandardError $err.FullName

    if (Test-Path $out.FullName) {
      Get-Content $out.FullName -ErrorAction SilentlyContinue | Write-Host
    }
    if (Test-Path $err.FullName) {
      Get-Content $err.FullName -ErrorAction SilentlyContinue | Write-Host
    }

    if ($proc.ExitCode -ne 0 -and -not $AllowFailure) {
      throw "vercel failed (exit $($proc.ExitCode))"
    }
  }
  finally {
    Remove-Item $out.FullName, $err.FullName -Force -ErrorAction SilentlyContinue
  }
}

function Get-SessionUrl {
  if ($env:SUPABASE_DIRECT) { return $env:SUPABASE_DIRECT.Trim() }
  $file = Join-Path $root ".env.supabase.dburl"
  if (Test-Path $file) { return (Get-Content $file -Raw).Trim() }
  throw "Set SUPABASE_DIRECT or create .env.supabase.dburl with Session pooler URI (5432)."
}

function Convert-ToTransactionPoolerUrl([string]$sessionUrl) {
  if ($sessionUrl -notmatch ':5432/') {
    throw "Expected Session pooler URL with port 5432. Copy from Supabase Connect → Session mode."
  }
  $url = $sessionUrl -replace ':5432/', ':6543/'
  if ($url -notmatch 'pgbouncer=true') {
    if ($url -match '\?') { $url += '&pgbouncer=true' } else { $url += '?pgbouncer=true' }
  }
  return $url
}

$sessionUrl = Get-SessionUrl
$databaseUrl = Convert-ToTransactionPoolerUrl $sessionUrl

Write-Host "Transaction pooler URL ready (port 6543)."
Write-Host "Updating Vercel DATABASE_URL (production + preview)..."

foreach ($envName in @("production", "preview")) {
  Invoke-VercelCli -CmdArgs @("env", "rm", "DATABASE_URL", $envName, "--yes") -AllowFailure
  Invoke-VercelCli -CmdArgs @(
    "env", "add", "DATABASE_URL", $envName,
    "--value", $databaseUrl,
    "--force", "--yes", "--sensitive"
  )
}

Write-Host "Deploying production..."
Invoke-VercelCli -CmdArgs @("--prod", "--yes")

Write-Host "Done. Clear cookies on tukit.app and test login."
