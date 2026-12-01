# OpenLiate Windows PowerShell 1-Click Installer (Bun · Node.js · Deno)
# Open Source OOP Framework for AI Agents (Class = Agent)

$ErrorActionPreference = "Stop"

Write-Host "==================================================" -ForegroundColor DarkGray
Write-Host "  OpenLiate — OOP Framework for AI Agents" -ForegroundColor Cyan
Write-Host "  Class = Agent · MIT License" -ForegroundColor DarkGray
Write-Host "==================================================" -ForegroundColor DarkGray

function Add-ToSessionPath([string]$Dir) {
    if ($Dir -and (Test-Path $Dir) -and -not (($env:PATH -split ';') -contains $Dir)) {
        $env:PATH = "$Dir;$env:PATH"
    }
}

$BunDir = if ($env:BUN_INSTALL) { $env:BUN_INSTALL } else { Join-Path $env:USERPROFILE ".bun" }
$DenoDir = if ($env:DENO_INSTALL) { $env:DENO_INSTALL } else { Join-Path $env:USERPROFILE ".deno" }

if (Get-Command bun -ErrorAction SilentlyContinue) {
    Write-Host "[+] Found Bun runtime. Installing openliate globally..." -ForegroundColor Green
    $env:BUN_INSTALL = $BunDir
    bun add -g openliate
    if ($LASTEXITCODE -ne 0) { throw "bun add -g openliate failed with exit code $LASTEXITCODE" }
    Add-ToSessionPath (Join-Path $BunDir "bin")
} elseif (Get-Command npm -ErrorAction SilentlyContinue) {
    Write-Host "[+] Found Node.js runtime. Installing openliate globally..." -ForegroundColor Green
    npm install -g openliate
    if ($LASTEXITCODE -ne 0) { throw "npm install -g openliate failed with exit code $LASTEXITCODE" }
    $NpmPrefix = (& npm prefix -g 2>$null)
    if ($NpmPrefix) { Add-ToSessionPath $NpmPrefix.Trim() }
} elseif (Get-Command deno -ErrorAction SilentlyContinue) {
    Write-Host "[+] Found Deno runtime. Installing openliate globally..." -ForegroundColor Green
    deno install -g -A -f --root $DenoDir -n liate npm:openliate
    if ($LASTEXITCODE -ne 0) { throw "deno install failed with exit code $LASTEXITCODE" }
    Add-ToSessionPath (Join-Path $DenoDir "bin")
} else {
    Write-Host "[!] Neither Bun, Node.js, nor Deno detected. Installing Bun..." -ForegroundColor Yellow
    irm https://bun.sh/install.ps1 | iex
    $env:BUN_INSTALL = $BunDir
    Add-ToSessionPath (Join-Path $BunDir "bin")
    bun add -g openliate
    if ($LASTEXITCODE -ne 0) { throw "bun add -g openliate failed with exit code $LASTEXITCODE" }
}

Write-Host "`n[✓] OpenLiate installed successfully!" -ForegroundColor Green
if (Get-Command liate -ErrorAction SilentlyContinue) {
    & liate --version
}
Write-Host "    Try: liate --help" -ForegroundColor White
Write-Host "    New: liate create my-agent" -ForegroundColor White
