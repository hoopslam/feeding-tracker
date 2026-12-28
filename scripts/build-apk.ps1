# Builds the signed release APK on Windows and puts it in dist/.
# Needs Java 17 and the Android SDK under C:\dev. See docs/RELEASING.md.
param([switch]$Clean)
$ErrorActionPreference = "Stop"

$repo = Split-Path $PSScriptRoot
$dev = "C:\dev"
# A copy outside OneDrive: Android builds need short paths and write thousands of files.
$work = "$dev\feeding-tracker"

$env:JAVA_HOME = (Get-ChildItem "$dev\jdk" -Directory | Select-Object -First 1).FullName
$env:ANDROID_HOME = "$dev\android-sdk"
$env:GRADLE_USER_HOME = "$dev\gradle"
$env:CI = "1"

function Invoke-Step([string]$Name, [scriptblock]$Run) {
  Write-Host "== $Name"
  & $Run
  if ($LASTEXITCODE -ne 0) { throw "$Name failed" }
}

# Mirrors the files as they are now, committed or not. Excluded folders are left alone in the copy.
Write-Host "== Copy sources"
robocopy $repo $work /MIR /XD "$repo\.git" "$work\.git" "$repo\node_modules" "$work\node_modules" "$repo\android" "$work\android" "$repo\dist" "$repo\.expo" "$work\.expo" "$repo\worker\node_modules" /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copy failed" }

if ($Clean) {
  Remove-Item "$dev\x", "$work\node_modules\.build-apk-lock" -Recurse -Force -ErrorAction SilentlyContinue
}

Push-Location $work
try {
  $lock = (Get-FileHash package-lock.json).Hash
  $stamp = "node_modules\.build-apk-lock"
  if (-not (Test-Path $stamp) -or (Get-Content $stamp) -ne $lock) {
    Invoke-Step "Install packages" { npm ci --no-audit --no-fund }
    Set-Content $stamp $lock
  }
  $prebuild = @("expo", "prebuild", "--platform", "android", "--no-install")
  if ($Clean) { $prebuild += "--clean" }
  Invoke-Step "Generate the Android project" { npx @prebuild }
  Push-Location android
  try {
    # A leftover Gradle daemon holds the output open, so a piped run never returns.
    Invoke-Step "Build" { .\gradlew.bat assembleRelease --no-daemon "-Pkotlin.compiler.execution.strategy=in-process" --console=plain --quiet -I "$work\scripts\short-paths.gradle" }
  } finally { Pop-Location }

  $apk = "$work\android\app\build\outputs\apk\release\app-release.apk"
  $signer = Get-ChildItem "$env:ANDROID_HOME\build-tools\*\lib\apksigner.jar" | Sort-Object FullName | Select-Object -Last 1
  $certs = & "$env:JAVA_HOME\bin\java.exe" -jar $signer.FullName verify --print-certs $apk
  if (-not ($certs -match "fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c")) {
    throw "The APK is not signed with signing/debug.keystore, so it would not install as an update"
  }
} finally { Pop-Location }

$version = (Get-Content "$repo\app.json" -Raw | ConvertFrom-Json).expo.version
New-Item -ItemType Directory -Force "$repo\dist" | Out-Null
$out = "$repo\dist\feeding-tracker-$version-local.apk"
Copy-Item $apk $out -Force
Write-Host "Built $out"
