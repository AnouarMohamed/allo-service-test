param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('unit', 'integration', 'functional')]
    [string]$Mode
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')

function Invoke-Checked {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Executable failed with exit code $LASTEXITCODE"
    }
}

if (Get-Command py -ErrorAction SilentlyContinue) {
    Invoke-Checked py @('-3', 'scripts/verify-spreadsheet-coverage.py')
} elseif (Get-Command python3 -ErrorAction SilentlyContinue) {
    Invoke-Checked python3 @('scripts/verify-spreadsheet-coverage.py')
} else {
    Invoke-Checked python @('scripts/verify-spreadsheet-coverage.py')
}

if ($Mode -eq 'unit' -or $Mode -eq 'integration') {
    $image = 'allo-service-spreadsheet-tests'
    Invoke-Checked docker @('build', '-q', '-t', $image, '-f', 'Allo-Service-backend/Dockerfile', 'Allo-Service-backend')
    if ($Mode -eq 'unit') {
        $testCommand = 'touch .env && php artisan test --filter=PrestataireSpreadsheetUnitTest --compact'
    } else {
        $testCommand = 'touch .env && php artisan test --filter=PrestataireSpreadsheetIntegrationTest --compact'
    }
    Invoke-Checked docker @(
        'run', '--rm', '--entrypoint', 'sh',
        '-e', 'APP_ENV=testing',
        '-e', 'APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
        $image, '-c', $testCommand
    )
    exit 0
}

$project = 'allo_sheet_{0}_{1}' -f $PID, [Guid]::NewGuid().ToString('N').Substring(0, 8)
$previousPort = $env:APP_PORT
$previousBaseUrl = $env:E2E_BASE_URL
if (-not $env:APP_PORT) { $env:APP_PORT = '3200' }

try {
    Invoke-Checked docker @('compose', '-p', $project, 'up', '--build', '-d', 'frontend')
    Invoke-Checked docker @('compose', '-p', $project, 'exec', '-T', 'backend', 'php', 'artisan', 'db:seed', '--class=CategorySeeder', '--force')
    Push-Location -LiteralPath 'Allo-Service-frontend'
    try {
        Invoke-Checked npm @('ci')
        Invoke-Checked npx @('playwright', 'install', 'chromium')
        $env:E2E_BASE_URL = "http://localhost:$env:APP_PORT"
        Invoke-Checked npm @('run', 'test:e2e')
    } finally {
        Pop-Location
    }
} finally {
    try {
        Invoke-Checked docker @('compose', '-p', $project, 'down', '-v')
    } finally {
        $env:APP_PORT = $previousPort
        $env:E2E_BASE_URL = $previousBaseUrl
    }
}
