# Share the running app with the judges through a temporary Cloudflare link, protected by a password.
# The data never leaves this PC: the tunnel only forwards requests to server.py here (license sections 3a/4b).
#   .\share-demo.ps1 -Password "something-long"
# Send the https://....trycloudflare.com link and the password to the judges privately. Ctrl+C stops everything.
param([Parameter(Mandatory = $true)][string]$Password, [int]$Port = 8787)

$cloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cloudflared) { $cloudflared = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
if (-not (Test-Path $cloudflared)) { throw "cloudflared not found. Install it: winget install Cloudflare.cloudflared" }
if ($Password.Length -lt 8) { throw "Use a password of at least 8 characters." }

$env:DEMO_PASSWORD = $Password
$env:PORT = "$Port"
$server = Start-Process python -ArgumentList "server.py" -WorkingDirectory $PSScriptRoot -NoNewWindow -PassThru
try {
    Write-Host "Starting tunnel... look for the https://....trycloudflare.com line below." -ForegroundColor Cyan
    & $cloudflared tunnel --no-autoupdate --url "http://127.0.0.1:$Port"
} finally {
    Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
}
