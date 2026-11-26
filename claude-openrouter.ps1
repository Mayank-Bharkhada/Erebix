
param()

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "       AI CODING MODEL SELECTOR" -ForegroundColor Cyan
Write-Host "             OpenRouter" -ForegroundColor DarkCyan
Write-Host "============================================" -ForegroundColor Cyan

# Model selection
Write-Host ""
Write-Host "Select your coding task:" -ForegroundColor Yellow
Write-Host ""

Write-Host "1. Routine coding / Small fixes" -ForegroundColor Green
Write-Host "   Tencent HY4 Flash"
Write-Host "   tencent/hy4-flash"
Write-Host "   $0.035 / $0.1405 per 1M tokens"
Write-Host ""

Write-Host "2. General coding / Reasoning" -ForegroundColor Green
Write-Host "   GPT-6 Luna"
Write-Host "   openai/gpt-6-luna"
Write-Host "   $0.10 / $0.50 per 1M tokens"
Write-Host ""

Write-Host "3. Complex agentic coding" -ForegroundColor Green
Write-Host "   DeepSeek V4.1 Flash 1017"
Write-Host "   deepseek/deepseek-v4.1-flash-1017"
Write-Host "   Provider-dependent pricing"
Write-Host ""

Write-Host "4. Long-running agent tasks" -ForegroundColor Green
Write-Host "   Xiaomi MiMo V2.6 Flash"
Write-Host "   xiaomi/mimo-v2.6-flash"
Write-Host "   $0.14 / $0.28 per 1M tokens"
Write-Host ""

$choice = Read-Host "Enter your choice (1-4)"

$Model = switch ($choice) {
    "1" { "tencent/hy4-flash" }
    "2" { "openai/gpt-6-luna" }
    "3" { "deepseek/deepseek-v4.1-flash-1017" }
    "4" { "xiaomi/mimo-v2.6-flash" }
    default { throw "Invalid selection. Please run the script again." }
}

Write-Host ""
Write-Host "Selected model: $Model" -ForegroundColor Cyan

# Always request API key
Write-Host ""
$secureKey = Read-Host "Enter your OpenRouter API key" -AsSecureString

$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)

try {
    $apiKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}

# Validate API key
if ([string]::IsNullOrWhiteSpace($apiKey) -or -not $apiKey.StartsWith("sk-or-")) {
    throw "Invalid OpenRouter API key."
}

# OpenRouter configuration
$env:OPENROUTER_API_KEY = $apiKey
$env:ANTHROPIC_BASE_URL = "https://openrouter.ai/api"
$env:ANTHROPIC_AUTH_TOKEN = $apiKey
$env:ANTHROPIC_API_KEY = ""

# Disable server-side Auto Mode classifier
$env:CLAUDE_CODE_AUTO_MODE_SERVER = "0"

# Set selected model for every Claude Code model category
$env:ANTHROPIC_MODEL = $Model
$env:ANTHROPIC_DEFAULT_OPUS_MODEL = $Model
$env:ANTHROPIC_DEFAULT_SONNET_MODEL = $Model
$env:ANTHROPIC_DEFAULT_HAIKU_MODEL = $Model
$env:CLAUDE_CODE_SUBAGENT_MODEL = $Model

# Verify Claude Code installation
if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
    throw "Claude Code is not installed or not available in PATH."
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "Model: $Model" -ForegroundColor Green
Write-Host "Provider: OpenRouter" -ForegroundColor Green
Write-Host "Launching Claude Code..." -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# Launch Claude Code
& claude @args

exit $LASTEXITCODE
