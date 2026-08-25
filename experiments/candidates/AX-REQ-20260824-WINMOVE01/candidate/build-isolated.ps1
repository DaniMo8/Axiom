param(
  [Parameter(Mandatory = $true)][string]$OutputRoot
)
$ErrorActionPreference = 'Stop'
$candidateRoot = (Resolve-Path $PSScriptRoot).Path
$output = [System.IO.Path]::GetFullPath($OutputRoot)
if ($output.StartsWith($candidateRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'Build output must remain outside candidate authority.'
}
New-Item -ItemType Directory -Force -Path $output | Out-Null
$env:DOTNET_CLI_HOME = Join-Path $output '.dotnet-home'
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = '1'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$project = Join-Path $candidateRoot 'native-host\WinMoveHost.csproj'
$bin = Join-Path $output 'bin\'
$obj = Join-Path $output 'obj\'
dotnet restore $project -p:RestoreIgnoreFailedSources=true -p:BaseIntermediateOutputPath=$obj
if ($LASTEXITCODE -ne 0) { throw "dotnet restore failed with exit code $LASTEXITCODE" }
dotnet build $project -c Release --no-restore `
  -p:BaseOutputPath=$bin -p:BaseIntermediateOutputPath=$obj
if ($LASTEXITCODE -ne 0) { throw "dotnet build failed with exit code $LASTEXITCODE" }
