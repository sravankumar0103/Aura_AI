# Aura — start backend + frontend in two PowerShell windows (Windows).
$root = $PSScriptRoot

Write-Host "Launching Aura..." -ForegroundColor Magenta

# Backend (port 8000) in its own window.
Start-Process powershell -ArgumentList @(
  "-NoExit", "-Command",
  "cd '$root\backend'; Write-Host 'Aura backend :8000' -ForegroundColor Magenta; .\venv\Scripts\python.exe -m uvicorn app.main:app --port 8000"
)

Start-Sleep -Seconds 2

# Frontend (port 5173) in its own window.
Start-Process powershell -ArgumentList @(
  "-NoExit", "-Command",
  "cd '$root\frontend'; Write-Host 'Aura frontend :5173' -ForegroundColor Magenta; npm run dev"
)

Write-Host ""
Write-Host "Two windows opened:" -ForegroundColor Green
Write-Host "  Frontend : http://localhost:5173"
Write-Host "  Backend  : http://localhost:8000/docs"
Write-Host "Close those windows to stop the servers." -ForegroundColor DarkGray
