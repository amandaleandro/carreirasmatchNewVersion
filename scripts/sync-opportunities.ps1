$ErrorActionPreference = 'Stop'
Set-Location 'C:\Users\amandalscarmo\Documents\carreirasmatch'
$logDir = Join-Path (Get-Location) 'data\logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("sync-{0}.log" -f (Get-Date -Format 'yyyy-MM-dd'))
& 'C:\Users\amandalscarmo\AppData\Local\Programs\Python\Python311\python.exe' 'scripts\sync-opportunities.py' --user 'demo@carreirasmatch.local' *>> $logFile
