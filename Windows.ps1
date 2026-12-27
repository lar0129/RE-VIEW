param([ValidateSet('Preview','Record','Enable','Disable','Login','Server','Stop')][string]$Action = 'Preview')
$ErrorActionPreference = 'Stop'
$server = Join-Path $PSScriptRoot 'server.js'
$watch = Join-Path $PSScriptRoot 'vendor\activitywatch\aw-qt.exe'
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'RE-VIEW ActivityWatch.lnk'
$base = 'http://127.0.0.1:47831'
$psExe = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$shortcutArgs = '-NoProfile -WindowStyle Hidden -File "' + $PSCommandPath + '" -Action Login'
function Test-REViewReady {
    try {
        $state = Invoke-RestMethod -Uri "$base/api/state" -Headers @{'X-RE-View'='1'} -TimeoutSec 2
        return ($null -ne $state.cfg.focusMin)
    } catch { return $false }
}
if ($Action -in 'Enable','Disable') {
    $exists = Test-Path -LiteralPath $startup
    $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($startup)
    if ($exists -and ($shortcut.Arguments -ne $shortcutArgs -or $shortcut.TargetPath -ne $psExe)) {
        throw 'An unrelated shortcut already uses this name. It has been left unchanged.'
    }
    if ($Action -eq 'Disable') {
        if ($exists) { Remove-Item -LiteralPath $startup }
        Write-Output 'Login launch is disabled. To stop recording now, quit ActivityWatch in the tray.'
        exit 0
    }
    if (-not (Test-Path -LiteralPath $watch)) {throw 'ActivityWatch is missing.'}
    $shortcut.TargetPath = $psExe
    $shortcut.Arguments = $shortcutArgs
    $shortcut.WorkingDirectory = $PSScriptRoot
    $shortcut.IconLocation = (Join-Path $PSScriptRoot 'web\RE-VIEW.ico') + ',0'
    $shortcut.Description = 'Launch ActivityWatch and the local RE:VIEW dashboard at login'
    $shortcut.Save()
    Write-Output 'Login launch enabled for ActivityWatch and RE:VIEW. Use Disable-Login.cmd to remove it.'
    exit 0
}
if ($Action -eq 'Stop') {
    $nodeProcesses = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'"
    foreach ($candidate in $nodeProcesses) {
        if ($candidate.CommandLine -and $candidate.CommandLine.TrimEnd().EndsWith('"' + $server + '"')) {
            Stop-Process -Id $candidate.ProcessId
        }
    }
    Write-Output 'Dashboard stopped. To stop recording, quit ActivityWatch in the tray.'
    exit 0
}
$node = (Get-Command 'node.exe' -CommandType Application | Select-Object -First 1).Source
if (-not $node) { throw 'Install Node.js 22.14 or later first.' }
if ($Action -in 'Login','Record') {
    if (-not (Test-Path -LiteralPath $watch)) {throw 'ActivityWatch is missing.'}
    if (-not (Get-Process -Name 'aw-qt' -ErrorAction SilentlyContinue) -and
        -not (Get-NetTCPConnection -State Listen -LocalPort 5600 -ErrorAction SilentlyContinue)) {
        Start-Process -FilePath $watch -WorkingDirectory (Split-Path -Parent $watch) -WindowStyle Hidden
    }
}
if (-not (Test-REViewReady)) {
    $dataDir = Join-Path $PSScriptRoot 'data'
    New-Item -Path $dataDir -ItemType Directory -Force | Out-Null
    Start-Process -FilePath $node -ArgumentList ('"'+$server+'"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardError (Join-Path $dataDir 'server.log')
    for ($attempt=0; $attempt -lt 10; $attempt++) {
        Start-Sleep -Milliseconds 300
        if (Test-REViewReady) {break}
    }
}
if (-not (Test-REViewReady)) {throw 'Could not start RE:VIEW. See data\server.log.'}
if ($Action -in 'Preview','Record') {
    $mode = if ($Action -eq 'Preview') {'demo'} else {'live'}
    Start-Process -FilePath "$base/?mode=$mode"
}
