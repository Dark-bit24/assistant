$ErrorActionPreference = "Stop"
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
  throw "Microsoft .NET Framework C# compiler not found at $csc"
}

$desktopDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $desktopDir
$buildDir = Join-Path $desktopDir "build"
New-Item -ItemType Directory -Force -Path $buildDir | Out-Null

$ico = Join-Path $desktopDir "Cove.ico"
$launcherExe = Join-Path $buildDir "Cove.exe"
$uninstallerExe = Join-Path $buildDir "Uninstall-Cove.exe"
$setupOut = Join-Path $projectRoot "frontend\public\Cove-Setup.exe"

Write-Host "1/3 Compiling Cove.exe..."
& $csc /nologo /target:winexe /optimize+ /win32icon:$ico /out:$launcherExe /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll (Join-Path $desktopDir "CoveLauncher.cs")
if ($LASTEXITCODE -ne 0) { throw "Failed to compile Cove.exe" }

Write-Host "2/3 Compiling Uninstall-Cove.exe..."
& $csc /nologo /target:winexe /optimize+ /win32icon:$ico /out:$uninstallerExe /r:System.dll /r:System.Windows.Forms.dll (Join-Path $desktopDir "CoveUninstaller.cs")
if ($LASTEXITCODE -ne 0) { throw "Failed to compile Uninstall-Cove.exe" }

Write-Host "3/3 Compiling Cove-Setup.exe..."
& $csc /nologo /target:winexe /optimize+ /win32icon:$ico /out:$setupOut `
  /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll `
  /resource:"$launcherExe,Cove.exe" `
  /resource:"$uninstallerExe,Uninstall-Cove.exe" `
  /resource:"$ico,Cove.ico" `
  (Join-Path $desktopDir "CoveSetup.cs")
if ($LASTEXITCODE -ne 0) { throw "Failed to compile Cove-Setup.exe" }

$info = Get-Item $setupOut
Write-Host "Built $setupOut ($($info.Length) bytes)"
