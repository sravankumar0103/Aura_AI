# Aura — start the app (Windows). Fully client-side: just the frontend now.
$root = $PSScriptRoot

Write-Host "Starting Aura (browser AI + local/Supabase data)..." -ForegroundColor Magenta
Start-Process powershell -ArgumentList @(
  "-NoExit", "-Command",
  "cd '$root\frontend'; Write-Host 'Aura :5173' -ForegroundColor Magenta; npm run dev"
)

Write-Host ""
Write-Host "Aura is starting at http://localhost:5173" -ForegroundColor Green
Write-Host "First load fetches the AI models from a CDN (needs internet)." -ForegroundColor DarkGray
