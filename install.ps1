param(
  [switch]$Update,
  [switch]$Uninstall,
  [switch]$Doctor,
  [switch]$DryRun,
  [string]$Target = "",
  [string]$Layout = ""
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js (>= 18) is required to install OpenForge."
  exit 1
}

$targetArgs = @()
if ($Target -ne "") {
  $targetArgs += @("--target", $Target)
}

if ($Doctor) {
  & node --no-warnings (Join-Path $ScriptDir "scripts\doctor.mjs") @targetArgs
  exit $LASTEXITCODE
}

$manageArgs = @()
if ($Uninstall) { $manageArgs += "--uninstall" }
elseif ($Update) { $manageArgs += "--update" }
if ($DryRun) { $manageArgs += "--dry-run" }
if ($Layout -ne "") { $manageArgs += @("--layout", $Layout) }
$manageArgs += $targetArgs

& node (Join-Path $ScriptDir "scripts\manage.mjs") @manageArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not $Uninstall -and -not $DryRun) {
  & node --no-warnings (Join-Path $ScriptDir "scripts\doctor.mjs") @targetArgs
  exit $LASTEXITCODE
}
