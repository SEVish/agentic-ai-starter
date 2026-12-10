# Installs agentic-ai-starter on Windows. Usage (PowerShell):
#   irm https://raw.githubusercontent.com/SEVish/agentic-ai-starter/main/install.ps1 | iex
# Optional: $env:INSTALL_DIR="C:\apps\agent"; $env:REPO_REF="v1.0.0" before running.
$ErrorActionPreference = "Stop"

$RepoUrl    = if ($env:REPO_URL)    { $env:REPO_URL }    else { "https://github.com/SEVish/agentic-ai-starter.git" }
$RepoRef    = if ($env:REPO_REF)    { $env:REPO_REF }    else { "main" }
$InstallDir = if ($env:INSTALL_DIR) { $env:INSTALL_DIR } else { Join-Path $HOME "agentic-ai-starter" }

function Die($msg) { Write-Host "ERROR: $msg" -ForegroundColor Red; exit 1 }

if (-not (Get-Command git  -ErrorAction SilentlyContinue)) { Die "git is not installed. Install it from https://git-scm.com" }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Die "Node.js is not installed. Install Node 20+ from https://nodejs.org" }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { Die "npm is not installed (it ships with Node.js)." }
$nodeMajor = [int](node -p "process.versions.node.split('.')[0]")
if ($nodeMajor -lt 20) { Die "Node 20+ required, found $(node -v)." }

if (Test-Path (Join-Path $InstallDir ".git")) {
  Write-Host "Updating existing install in $InstallDir"
  git -C $InstallDir fetch --depth 1 origin $RepoRef; if ($LASTEXITCODE) { Die "git fetch failed" }
  git -C $InstallDir checkout -q FETCH_HEAD;          if ($LASTEXITCODE) { Die "git checkout failed" }
} else {
  if (Test-Path $InstallDir) { Die "$InstallDir exists and is not a git checkout. Set INSTALL_DIR to another path." }
  Write-Host "Cloning into $InstallDir"
  git clone --depth 1 --branch $RepoRef $RepoUrl $InstallDir; if ($LASTEXITCODE) { Die "git clone failed" }
}

Set-Location $InstallDir
# npm.cmd, not npm: plain "npm" resolves to npm.ps1, which execution policy often blocks.
npm.cmd ci --no-audit --no-fund; if ($LASTEXITCODE) { Die "npm ci failed" }

# Never overwrite an existing .env: it holds the team's key.
$envFile = Join-Path $InstallDir ".env"
if (-not (Test-Path $envFile)) {
  $key = $env:OPENAI_API_KEY
  if (-not $key) {
    $secure = Read-Host "Enter your OpenAI API key (leave blank to add later)" -AsSecureString
    $key = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
  }
  # Replace the whole line so no key from the example file survives.
  $lines = Get-Content ".env.example" | Where-Object { $_ -notmatch '^OPENAI_API_KEY=' }
  $lines += "OPENAI_API_KEY=$key"
  Set-Content -Path $envFile -Value $lines -Encoding utf8
  if (-not $key) { Write-Host "NOTE: add OPENAI_API_KEY to $envFile before starting." }
}

Write-Host ""
Write-Host "Installed. To run:"
Write-Host "  cd `"$InstallDir`"; npm.cmd start   (or: npm start from Command Prompt)"
Write-Host "Then open http://localhost:3000 (or the PORT set in .env)"
