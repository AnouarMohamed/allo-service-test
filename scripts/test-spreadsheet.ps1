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

if ($Mode -eq 'unit') {
    $image = 'allo-service-spreadsheet-tests'
    Invoke-Checked docker @('build', '-q', '-t', $image, '-f', 'Allo-Service-backend/Dockerfile', 'Allo-Service-backend')
    Invoke-Checked docker @(
        'run', '--rm', '--entrypoint', 'sh',
        '-e', 'APP_ENV=testing',
        '-e', 'APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
        $image, '-c', 'sh tests/run-spreadsheet-unit.sh'
    )
    exit 0
}

$project = 'allo_sheet_{0}_{1}' -f $PID, [Guid]::NewGuid().ToString('N').Substring(0, 8)
$previousPort = $env:APP_PORT
$previousBaseUrl = $env:E2E_BASE_URL
$previousDatabaseUrl = $env:DB_URL
$previousSslMode = $env:DB_SSLMODE
if (-not $env:APP_PORT) { $env:APP_PORT = '3200' }
$env:DB_URL = ''
$env:DB_SSLMODE = 'prefer'

try {
    if ($Mode -eq 'integration') {
        Invoke-Checked docker @('compose', '-p', $project, 'up', '--build', '-d', '--wait', 'backend')
        Invoke-Checked docker @('compose', '-p', $project, 'exec', '-T', '-e', 'APP_ENV=testing', 'backend', './vendor/bin/phpunit', '--filter=PrestataireSpreadsheetIntegrationTest', '--testdox')
        exit 0
    }
    Invoke-Checked docker @('compose', '-p', $project, 'up', '--build', '-d', '--wait', 'frontend')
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
        $env:DB_URL = $previousDatabaseUrl
        $env:DB_SSLMODE = $previousSslMode
    }
}
