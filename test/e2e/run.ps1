# End-to-end check of the Host half against the installed DSH runtime, in an isolated DSH home.
# Run from a DSH shell tool call (it provides DSH_NODE_EXECUTABLE and DSH_INSTALL_DIR):
#   powershell -ExecutionPolicy Bypass -File test\e2e\run.ps1
param([string]$HomeDir = (Join-Path ([System.IO.Path]::GetTempPath()) 'dsh-prompt-presets-e2e'))
$ErrorActionPreference = 'Stop'
$package = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$overlay = Join-Path $PSScriptRoot 'overlay.yml'
$bin = Join-Path $env:DSH_INSTALL_DIR 'lib\bin.js'
$profileDir = Join-Path $HomeDir 'profiles\e2e'

function Invoke-Dsh([string[]]$Arguments) {
  $start = [System.Diagnostics.ProcessStartInfo]::new($env:DSH_NODE_EXECUTABLE)
  $start.Arguments = (@($bin) + $Arguments | ForEach-Object { '"' + $_ + '"' }) -join ' '
  $start.EnvironmentVariables['ELECTRON_RUN_AS_NODE'] = '1'
  $start.EnvironmentVariables['DSH_HOME'] = $HomeDir
  $start.EnvironmentVariables['DEEPSEEK_API_KEY'] = 'e2e-dummy'
  $start.UseShellExecute = $false
  $start.RedirectStandardOutput = $true
  $start.RedirectStandardError = $true
  $start.StandardOutputEncoding = [System.Text.Encoding]::UTF8
  $start.StandardErrorEncoding = [System.Text.Encoding]::UTF8
  $process = [System.Diagnostics.Process]::Start($start)
  $stderr = $process.StandardError.ReadToEndAsync()
  $stdout = $process.StandardOutput.ReadToEnd()
  $process.WaitForExit()
  $stdout
  if ($stderr.Result.Trim() -ne '') { '[stderr]'; $stderr.Result }
  $script:exitCode = $process.ExitCode
}

if (-not (Test-Path (Join-Path $profileDir 'package.json'))) {
  # Create the isolated profile from the shipped minimal template; the overlay alone boots nothing useful yet.
  New-Item -ItemType Directory -Force -Path $HomeDir | Out-Null
  Invoke-Dsh @('--profile', 'e2e', '--from-default-profile', 'sdk-minimal', '--dump-config') | Out-Null
}
# Link the package the way a profile installation does, so its Host imports resolve.
$manifestPath = Join-Path $profileDir 'package.json'
$manifest = Get-Content -Raw $manifestPath | ConvertFrom-Json
$manifest.dependencies = [pscustomobject]@{ '@orifeather/dsh-prompt-presets' = 'link:' + ($package -replace '\\', '/') }
[System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 8), [System.Text.UTF8Encoding]::new($false))
$scope = Join-Path $profileDir 'node_modules\@orifeather'
New-Item -ItemType Directory -Force -Path $scope | Out-Null
$link = Join-Path $scope 'dsh-prompt-presets'
if (-not (Test-Path $link)) { New-Item -ItemType Junction -Path $link -Target $package | Out-Null }

Invoke-Dsh @('--profile', 'e2e', '--patch', $overlay)
exit $script:exitCode
