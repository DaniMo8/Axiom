param(
    [switch]$CheckPrerequisitesOnly
)

$ErrorActionPreference = "Stop"
$engineRoot = Split-Path -Parent $PSScriptRoot

$nodeCommand = Get-Command -Name "node" -ErrorAction SilentlyContinue
if ($null -eq $nodeCommand) {
    Write-Host "Axiom needs Node.js before it can open." -ForegroundColor Yellow
    Write-Host "Install the current Node.js LTS release from https://nodejs.org/, then reopen Axiom."
    exit 1
}

$npmCommand = Get-Command -Name "npm" -ErrorAction SilentlyContinue
if ($null -eq $npmCommand) {
    Write-Host "Axiom found Node.js, but npm is unavailable." -ForegroundColor Yellow
    Write-Host "Reinstall the current Node.js LTS release from https://nodejs.org/ and include npm, then reopen Axiom."
    exit 1
}

if ($CheckPrerequisitesOnly) {
    Write-Host "Axiom prerequisites are ready."
    exit 0
}

Push-Location $engineRoot
try {
    & $npmCommand.Source run build
    if ($LASTEXITCODE -ne 0) {
        throw "The TypeScript build failed."
    }

    $serverReady = $false
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:4173/" -Method Head -TimeoutSec 1
        $serverReady = $response.StatusCode -eq 200
    } catch {
        $serverReady = $false
    }

    if (-not $serverReady) {
        Start-Process -FilePath $nodeCommand.Source `
            -ArgumentList "tools/dev-server.mjs" `
            -WorkingDirectory $engineRoot `
            -WindowStyle Hidden

        for ($attempt = 0; $attempt -lt 40 -and -not $serverReady; $attempt += 1) {
            Start-Sleep -Milliseconds 100
            try {
                $response = Invoke-WebRequest -Uri "http://127.0.0.1:4173/" -Method Head -TimeoutSec 1
                $serverReady = $response.StatusCode -eq 200
            } catch {
                $serverReady = $false
            }
        }
    }

    if (-not $serverReady) {
        throw "The local engine server did not start on port 4173."
    }

    Start-Process "http://127.0.0.1:4173/"
} finally {
    Pop-Location
}
