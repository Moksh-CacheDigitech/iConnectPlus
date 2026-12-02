# iConnect+ ESS Mobile / PWA User Manual

English walkthrough for employees using the iConnect+ Employee Self-Service app (React Native store builds and Android PWA). Same screens in both.

## Outputs

| File | Description |
|------|-------------|
| `ess-user-manual.html` | Print-ready HTML (ERP theme) |
| `iConnect-Plus-ESS-User-Manual.pdf` | PDF printed via headless Chrome |
| `assets/screenshots/` | Phone-viewport PNGs from production PWA |

## Audience

New employees learning Feed, Tasks, Attendance, Hub, and Profile. Sign in with your company ESS work email and password. Do not store passwords in this folder.

## Capture notes

Screenshots were taken from the production PWA (`https://ess.iconnectplus.in`) in a ~390×844 phone viewport. Re-capture by signing in with your company ESS login, walking the bottom dock and Hub destinations, and saving PNGs into `assets/screenshots/`.

If browser captures include a black gutter beside the phone UI, crop before printing:

```powershell
python docs/user-manuals/ess/_crop_screenshots.py
```

## Rebuild PDF

Prefer writing the PDF under `C:\Temp` (OneDrive can produce a tiny/corrupt file if Chrome prints straight into the repo):

```powershell
# Prefer Chrome; Edge works the same if Chrome is not installed.
$browser = "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe"
if (-not (Test-Path $browser)) {
  $browser = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
}
$htmlDir = "c:\Users\cache\OneDrive\Documents\enterprise-erp\docs\user-manuals\ess"
$pdfTemp = "C:\Temp\iConnect-Plus-ESS-User-Manual.pdf"
New-Item -ItemType Directory -Force -Path C:\Temp | Out-Null

Set-Location $htmlDir
$proc = Start-Process -PassThru -NoNewWindow -FilePath python -ArgumentList "-m","http.server","8891"
Start-Sleep -Seconds 2
& $browser --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$pdfTemp" "http://127.0.0.1:8891/ess-user-manual.html"
Copy-Item $pdfTemp "$htmlDir\iConnect-Plus-ESS-User-Manual.pdf" -Force
Stop-Process -Id $proc.Id -Force
```
