# ==============================================================================
# University Knowledge Management & Intelligent Document Retrieval System
# Automated 1-Click Setup and Startup Script
# ==============================================================================
param(
    [switch]$Ingest,
    [string]$DocsPath = ""
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"

function Write-Step {
    param([string]$Text)
    Write-Host "`n====================================================================" -ForegroundColor Cyan
    Write-Host "  $Text" -ForegroundColor Cyan
    Write-Host "====================================================================" -ForegroundColor Cyan
}

function Write-Success {
    param([string]$Text)
    Write-Host "[OK] $Text" -ForegroundColor Green
}

function Write-Info {
    param([string]$Text)
    Write-Host "[INFO] $Text" -ForegroundColor Yellow
}

function Write-Err {
    param([string]$Text)
    Write-Host "[ERROR] $Text" -ForegroundColor Red
}

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$VenvPython = Join-Path $BackendDir "venv\Scripts\python.exe"
$IngestScript = Join-Path $BackendDir "scripts\ingest_local_docs.py"

if ($Ingest) {
    Write-Step "Running Batch Document Ingestion..."
    if (-not (Test-Path $VenvPython)) {
        Write-Err "Virtual environment not found at $VenvPython. Run start_chatbot.ps1 once without -Ingest first."
        exit 1
    }
    if ($DocsPath -and $DocsPath.Trim() -ne "") {
        & $VenvPython $IngestScript $DocsPath
    } else {
        & $VenvPython $IngestScript
    }
    exit $LASTEXITCODE
}

Clear-Host
Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "   UNIVERSITY KNOWLEDGE RETRIEVAL CHATBOT (1-CLICK RUNNER)" -ForegroundColor Green
Write-Host "====================================================================" -ForegroundColor Cyan
Write-Host "This script will check prerequisites, install missing dependencies,"
Write-Host "pull required AI models, and start both the Backend and Frontend."
Write-Host "--------------------------------------------------------------------`n"

# ------------------------------------------------------------------------------
# STEP 1: Check Python
# ------------------------------------------------------------------------------
Write-Step "Step 1/5: Checking Python Installation..."
$pythonCmd = Get-Command "python" -ErrorAction SilentlyContinue

if (-not $pythonCmd) {
    Write-Err "Python was not found in your system PATH."
    Write-Info "Please install Python 3.10+ from https://www.python.org/downloads/"
    Write-Info "Make sure to check the box: [x] 'Add python.exe to PATH' during installation."
    $openUrl = Read-Host "Would you like to open the Python download page now? (Y/N)"
    if ($openUrl -match "^[yY]") {
        Start-Process "https://www.python.org/downloads/"
    }
    Read-Host "`nPress Enter to exit..."
    exit 1
}

$pyVersion = (& python --version 2>&1)
Write-Success "Found $pyVersion"

# ------------------------------------------------------------------------------
# STEP 2: Check Node.js and npm
# ------------------------------------------------------------------------------
Write-Step "Step 2/5: Checking Node.js and npm..."
$nodeCmd = Get-Command "node" -ErrorAction SilentlyContinue
$npmCmd = Get-Command "npm" -ErrorAction SilentlyContinue

if (-not $nodeCmd -or -not $npmCmd) {
    Write-Err "Node.js / npm was not found in your system PATH."
    Write-Info "Please install Node.js (LTS version recommended) from https://nodejs.org/"
    $openUrl = Read-Host "Would you like to open the Node.js download page now? (Y/N)"
    if ($openUrl -match "^[yY]") {
        Start-Process "https://nodejs.org/"
    }
    Read-Host "`nPress Enter to exit..."
    exit 1
}

$nodeVersion = (& node --version 2>&1)
$npmVersion = (& npm --version 2>&1)
Write-Success "Found Node.js $nodeVersion (npm $npmVersion)"

# ------------------------------------------------------------------------------
# STEP 3: Check Ollama & AI Models
# ------------------------------------------------------------------------------
Write-Step "Step 3/5: Checking Ollama & Local AI Models..."

$ollamaCmd = Get-Command "ollama" -ErrorAction SilentlyContinue
if (-not $ollamaCmd) {
    # Check default install path
    $defaultOllamaPath = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
    if (Test-Path $defaultOllamaPath) {
        $env:PATH = "$env:LOCALAPPDATA\Programs\Ollama;$env:PATH"
        $ollamaCmd = Get-Command "ollama" -ErrorAction SilentlyContinue
    }
}

if (-not $ollamaCmd) {
    Write-Info "Ollama is not installed on this machine."
    $installChoice = Read-Host "Would you like this script to download and launch the Ollama installer? (Y/N)"
    if ($installChoice -match "^[yY]") {
        Write-Info "Downloading Ollama installer from https://ollama.com/download/OllamaSetup.exe ..."
        $installerPath = Join-Path $env:TEMP "OllamaSetup.exe"
        try {
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -Uri "https://ollama.com/download/OllamaSetup.exe" -OutFile $installerPath -UseBasicParsing
            Write-Success "Ollama installer downloaded. Launching installer..."
            Start-Process -FilePath $installerPath -Wait
            Write-Info "Checking if Ollama command is now available..."
            $env:PATH = "$env:LOCALAPPDATA\Programs\Ollama;$env:PATH"
            $ollamaCmd = Get-Command "ollama" -ErrorAction SilentlyContinue
        } catch {
            Write-Err "Failed to download Ollama automatically: $_"
            Start-Process "https://ollama.com/download"
            Read-Host "Please complete Ollama installation and then press Enter to continue..."
            $ollamaCmd = Get-Command "ollama" -ErrorAction SilentlyContinue
        }
    } else {
        Write-Err "Ollama is required to run the local LLM and embedding models."
        Read-Host "`nPress Enter to exit..."
        exit 1
    }
}

# Verify Ollama service is running
$ollamaRunning = $false
try {
    $res = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -Method Get -TimeoutSec 2 -ErrorAction SilentlyContinue
    $ollamaRunning = $true
} catch {
    $ollamaRunning = $false
}

if (-not $ollamaRunning) {
    Write-Info "Starting Ollama background server..."
    Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
    Start-Sleep -Seconds 3
    for ($i = 0; $i -lt 10; $i++) {
        try {
            $res = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -Method Get -TimeoutSec 2 -ErrorAction SilentlyContinue
            $ollamaRunning = $true
            break
        } catch {
            Start-Sleep -Seconds 1
        }
    }
}

if ($ollamaRunning) {
    Write-Success "Ollama server is active on http://127.0.0.1:11434"
} else {
    Write-Err "Unable to reach Ollama server. Please launch Ollama manually from the Start Menu."
    Read-Host "`nPress Enter to exit..."
    exit 1
}

# Verify required models: nomic-embed-text and llama3.2:3b
$installedModels = (& ollama list 2>&1)

if ($installedModels -notmatch "nomic-embed-text") {
    Write-Info "Embedding model 'nomic-embed-text' not found. Pulling now (~274 MB)..."
    & ollama pull nomic-embed-text
    if ($LASTEXITCODE -ne 0) {
        Write-Err "Failed to pull nomic-embed-text. Please check your internet connection."
    } else {
        Write-Success "nomic-embed-text embedding model downloaded."
    }
} else {
    Write-Success "Embedding model 'nomic-embed-text' is ready."
}

if ($installedModels -notmatch "llama3.2:3b") {
    Write-Info "Generation model 'llama3.2:3b' not found. Pulling now (~2.0 GB)..."
    Write-Info "Note: This may take several minutes depending on your internet speed."
    & ollama pull llama3.2:3b
    if ($LASTEXITCODE -ne 0) {
        Write-Err "Failed to pull llama3.2:3b. You can pull it later via 'ollama pull llama3.2:3b'."
    } else {
        Write-Success "llama3.2:3b model downloaded."
    }
} else {
    Write-Success "Generation model 'llama3.2:3b' is ready."
}

# ------------------------------------------------------------------------------
# STEP 4: Setup Python Backend & Node.js Frontend Dependencies
# ------------------------------------------------------------------------------
Write-Step "Step 4/5: Preparing Backend & Frontend Dependencies..."

# 4a. Backend Virtual Environment
if (-not (Test-Path $VenvPython)) {
    Write-Info "Creating Python virtual environment in backend\venv..."
    & python -m venv (Join-Path $BackendDir "venv")
    if (-not (Test-Path $VenvPython)) {
        Write-Err "Failed to create virtual environment."
        exit 1
    }
    Write-Success "Virtual environment created."
}

Write-Info "Installing / verifying backend dependencies from requirements.txt..."
& $VenvPython -m pip install --upgrade pip
& $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")
if ($LASTEXITCODE -ne 0) {
    Write-Err "Failed to install backend dependencies. Please check the error messages above."
    Read-Host "`nPress Enter to exit..."
    exit 1
}
Write-Success "Backend dependencies are verified."

# 4b. Frontend Node Modules
$nodeModulesDir = Join-Path $FrontendDir "node_modules"
if (-not (Test-Path $nodeModulesDir)) {
    Write-Info "Installing frontend packages (npm install)..."
    Push-Location $FrontendDir
    try {
        & npm install
        Write-Success "Frontend packages installed."
    } finally {
        Pop-Location
    }
} else {
    Write-Success "Frontend node_modules are present."
}

# ------------------------------------------------------------------------------
# STEP 5: Launch Services & Open Browser
# ------------------------------------------------------------------------------
Write-Step "Step 5/5: Starting Services..."

# Check if Backend is already running on port 8000
$backendActive = $false
try {
    $res = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -Method Get -TimeoutSec 2 -ErrorAction SilentlyContinue
    if ($res.status -eq "ok") { $backendActive = $true }
} catch {
    $backendActive = $false
}

if (-not $backendActive) {
    Write-Info "Starting Backend on http://127.0.0.1:8000 ..."
    Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "title University Chatbot Backend && cd /d `"$BackendDir`" && .\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
} else {
    Write-Success "Backend is already running on port 8000."
}

# Check if Frontend is already running on port 5173
$frontendActive = $false
try {
    $res = Invoke-WebRequest -Uri "http://localhost:5173" -UseBasicParsing -TimeoutSec 2 -ErrorAction SilentlyContinue
    if ($res.StatusCode -eq 200) { $frontendActive = $true }
} catch {
    $frontendActive = $false
}

if (-not $frontendActive) {
    Write-Info "Starting Frontend on http://localhost:5173 ..."
    Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "title University Chatbot Frontend && cd /d `"$FrontendDir`" && npm run dev"
} else {
    Write-Success "Frontend is already running on port 5173."
}

# Wait for both services to be responsive
Write-Info "Waiting for servers to initialize..."
$maxWait = 30
$waited = 0
while ($waited -lt $maxWait) {
    try {
        $bCheck = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -Method Get -TimeoutSec 1 -ErrorAction SilentlyContinue
        $fCheck = Invoke-WebRequest -Uri "http://localhost:5173" -UseBasicParsing -TimeoutSec 1 -ErrorAction SilentlyContinue
        if ($bCheck.status -eq "ok" -and $fCheck.StatusCode -eq 200) {
            break
        }
    } catch {}
    Start-Sleep -Seconds 1
    $waited++
}

# Open the browser
Start-Process "http://localhost:5173"

Write-Host "`n====================================================================" -ForegroundColor Green
Write-Host "  CHATBOT SYSTEM IS LIVE AND RUNNING!" -ForegroundColor Green
Write-Host "====================================================================" -ForegroundColor Green
Write-Host "  * Frontend UI:   http://localhost:5173" -ForegroundColor White
Write-Host "  * Backend API:   http://127.0.0.1:8000" -ForegroundColor White
Write-Host "  * API Docs:      http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "--------------------------------------------------------------------"
Write-Host "  Default Admin Credentials:" -ForegroundColor Yellow
Write-Host "    Email:     admin_test@example.com" -ForegroundColor White
Write-Host "    Password:  test1234" -ForegroundColor White
Write-Host "--------------------------------------------------------------------"
Write-Host "  Tip: To stop the chatbot, run 'stop_chatbot.bat' or close the"
Write-Host "       two opened command windows."
Write-Host "====================================================================`n"

Read-Host "Press Enter to close this launcher window (services keep running)..."
