$ErrorActionPreference = "Stop"
$engineRoot = Split-Path -Parent $PSScriptRoot

Push-Location $engineRoot
try {
    & npm.cmd run build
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
        Start-Process -FilePath "node.exe" `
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
