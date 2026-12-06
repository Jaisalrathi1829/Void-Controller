<#
.SYNOPSIS
    Makes Void's own Android release key, once.

.DESCRIPTION
    Creates, in %USERPROFILE%\.void-signing\ — outside the project, so it can never be
    committed:

      void-release.jks   the key that signs Void's phone package
      key.properties     where it is and its password, read by the Android build

    You choose the password; it is typed here, not shown, and passed to keytool through
    an environment variable of this process only, never on a command line. From then on
    tools\build-android.ps1 signs with this key.

    Keep a copy of both files and the password somewhere safe (a password manager, a
    USB stick). Without them no update can be installed over a copy signed with this
    key: it would have to be uninstalled first.

    It refuses to run if a key is already there, so an existing key is never replaced.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File tools\create-release-key.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$dir   = Join-Path $env:USERPROFILE '.void-signing'
$store = Join-Path $dir 'void-release.jks'
$props = Join-Path $dir 'key.properties'
$alias = 'void'

if ((Test-Path $store) -or (Test-Path $props)) {
    Write-Host "A release key is already in $dir. Nothing was changed." -ForegroundColor Yellow
    exit 1
}

# keytool comes with the JDK the Android build already uses.
$javaHomes = @($env:JAVA_HOME, "$env:ProgramFiles\Android\Android Studio\jbr") | Where-Object { $_ }
$keytool = $javaHomes | ForEach-Object { Join-Path $_ 'bin\keytool.exe' } | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $keytool) { throw "keytool not found. Install Android Studio, or set JAVA_HOME to a JDK." }

function Read-Secret([string]$prompt) {
    $secure = Read-Host -AsSecureString $prompt
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

Write-Host "Choose a password for Void's release key (at least 8 characters)."
$pass = Read-Secret 'Password'
if ($pass.Length -lt 8) { throw "The password must be at least 8 characters." }
if ($pass -ne (Read-Secret 'Again')) { throw "The two passwords differ. Nothing was made." }

New-Item -ItemType Directory -Force -Path $dir | Out-Null
$env:VOID_KEY_PASS = $pass
try {
    & $keytool -genkeypair -noprompt `
        -keystore $store -storetype PKCS12 `
        -alias $alias -keyalg RSA -keysize 4096 -validity 36500 `
        -dname 'CN=Void, O=Personal' `
        -storepass:env VOID_KEY_PASS -keypass:env VOID_KEY_PASS | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "keytool failed (exit $LASTEXITCODE)." }

    # Read by the Android build (app\src-tauri\gen\android\app\build.gradle.kts).
    @(
        "storeFile=void-release.jks",
        "storePassword=$pass",
        "keyAlias=$alias",
        "keyPassword=$pass"
    ) | Set-Content -Path $props -Encoding ASCII

    # Readable by this Windows account only.
    foreach ($file in @($store, $props)) {
        & icacls $file /inheritance:r /grant:r "${env:USERNAME}:(R,W)" | Out-Null
    }

    $fingerprint = (& $keytool -list -v -keystore $store -alias $alias -storepass:env VOID_KEY_PASS |
        Select-String 'SHA256:').ToString().Trim()
}
finally {
    Remove-Item Env:\VOID_KEY_PASS -ErrorAction SilentlyContinue
    $pass = $null
}

Write-Host ""
Write-Host "Void's release key is made:" -ForegroundColor Green
Write-Host "  $store"
Write-Host "  $props"
Write-Host "  $fingerprint"
Write-Host ""
Write-Host "Back up both files and the password. The next phone build is signed with this key."
Write-Host "A copy of Void already on a phone was signed with the debug key: uninstall it once"
Write-Host "before installing a build signed with this one."
