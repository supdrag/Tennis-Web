$ErrorActionPreference = 'Stop'

$rootDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$pwshCommand = Get-Command pwsh -ErrorAction SilentlyContinue
$shellExe = if ($pwshCommand) { $pwshCommand.Source } else { 'powershell.exe' }

function Start-DevWindow {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Title,
    [Parameter(Mandatory = $true)]
    [string]$Command
  )

  $quotedRoot = $rootDir.Replace("'", "''")
  $windowCommand = @"
`$Host.UI.RawUI.WindowTitle = '$Title'
Set-Location '$quotedRoot'
$Command
"@

  Start-Process -FilePath $shellExe -ArgumentList @(
    '-NoExit',
    '-Command',
    $windowCommand
  ) | Out-Null
}

Start-DevWindow -Title 'Tennis Web - Frontend' -Command 'npm run dev:web'
Start-DevWindow -Title 'Tennis Web - API' -Command 'npm run dev:api'

Write-Host 'Started two dev windows: frontend dev:web, backend dev:api.'
