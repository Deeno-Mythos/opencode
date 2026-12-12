param(
  [int]$Port = 8080,
  [int]$Context = 32768,
  [string]$ModelPath = "",
  [string]$Alias = "minicpm2b"
)

$ErrorActionPreference = "Stop"

$server = Get-Command llama-server -ErrorAction SilentlyContinue
if ($null -eq $server) {
  $fallback = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages\ggml.llamacpp_Microsoft.Winget.Source_8wekyb3d8bbwe\llama-server.exe"
  if (Test-Path $fallback) {
    $serverPath = $fallback
  } else {
    throw "llama-server was not found. Install llama.cpp first (winget install ggml.llamacpp), then run this script again."
  }
} else {
  $serverPath = $server.Source
}

if ([string]::IsNullOrWhiteSpace($ModelPath)) {
  $pattern = Join-Path $env:USERPROFILE ".cache\huggingface\hub\models--bunnycore--MiniCPM5-2B-Code\snapshots\*\MiniCPM5-2B.Q8_0.gguf"
  $found = Get-ChildItem $pattern -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($null -eq $found) {
    throw "MiniCPM5-2B.Q8_0.gguf was not found under $env:USERPROFILE\.cache\huggingface\hub\models--bunnycore--MiniCPM5-2B-Code. Pass -ModelPath with the full path to your .gguf file."
  }
  $ModelPath = $found.FullName
}

Write-Host "Starting llama.cpp server..."
Write-Host "  Model:   $ModelPath"
Write-Host "  Alias:   $Alias"
Write-Host "  Address: http://127.0.0.1:$Port/v1"
Write-Host "  Context: $Context"
Write-Host "Press Ctrl+C to stop."
& $serverPath -m $ModelPath --alias $Alias --host 127.0.0.1 --port $Port -c $Context --parallel 1
