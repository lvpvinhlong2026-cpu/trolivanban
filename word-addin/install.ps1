param(
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$CertsDir = Join-Path $ProjectRoot 'certs'
$PublicDir = Join-Path $ProjectRoot 'public'
$AddinGuid = '{9c8a4b21-7e3d-4c5e-9a12-3f8d5b6e4a10}'
$ShareName = 'LVPWordAddin'
$CatalogRegPath = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\$AddinGuid"
$DevRegPath = "HKCU:\Software\Microsoft\Office\16.0\WEF\Developer\$AddinGuid"

if ($Uninstall) {
  Write-Host "[*] Dang go cai dat Word Add-in..." -ForegroundColor Yellow
  if (Test-Path $CatalogRegPath) { Remove-Item -Path $CatalogRegPath -Recurse -Force }
  if (Test-Path $DevRegPath) { Remove-Item -Path $DevRegPath -Recurse -Force }
  cmd /c "net share $ShareName /delete /y" 2>$null | Out-Null
  Get-ChildItem Cert:\CurrentUser\Root | Where-Object { $_.FriendlyName -eq 'LVP Word Add-in Localhost' } | Remove-Item -ErrorAction SilentlyContinue
  Get-ChildItem Cert:\CurrentUser\My | Where-Object { $_.FriendlyName -eq 'LVP Word Add-in Localhost' } | Remove-Item -ErrorAction SilentlyContinue
  Write-Host "[V] Da go cai dat thanh cong!" -ForegroundColor Green
  exit 0
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  CAI DAT TIEN ICH TRO LY VAN BAN AI VAO MICROSOFT WORD" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# 1. Tao icon PNG neu chua co
if (-not (Test-Path $PublicDir)) { New-Item -ItemType Directory -Path $PublicDir | Out-Null }
Add-Type -AssemblyName System.Drawing
foreach ($s in 32, 80) {
  $iconPath = Join-Path $PublicDir "word-icon-$s.png"
  if (-not (Test-Path $iconPath)) {
    $bmp = New-Object System.Drawing.Bitmap $s, $s
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(15, 108, 189))
    $g.FillRectangle($brush, 0, 0, $s, $s)
    $fontSize = [math]::Round($s * 0.40)
    $font = New-Object System.Drawing.Font('Segoe UI', $fontSize, [System.Drawing.FontStyle]::Bold)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = 'Center'
    $sf.LineAlignment = 'Center'
    $g.DrawString('AI', $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF(0, 0, $s, $s)), $sf)
    $bmp.Save($iconPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
  }
}
Write-Host "[1/3] Da chuan bi icon cho thanh cong cu Word." -ForegroundColor Green

# 2. Tao chung chi HTTPS localhost tin cay (khong can OpenSSL)
if (-not (Test-Path $CertsDir)) { New-Item -ItemType Directory -Path $CertsDir | Out-Null }
$crtFile = Join-Path $CertsDir 'localhost.crt'
$keyFile = Join-Path $CertsDir 'localhost.key'

$existingCert = Get-ChildItem Cert:\CurrentUser\My | Where-Object { $_.FriendlyName -eq 'LVP Word Add-in Localhost' } | Select-Object -First 1
if (-not $existingCert -or -not (Test-Path $crtFile) -or -not (Test-Path $keyFile)) {
  if ($existingCert) { $existingCert | Remove-Item -ErrorAction SilentlyContinue }
  $cert = New-SelfSignedCertificate `
    -DnsName 'localhost', '127.0.0.1' `
    -CertStoreLocation 'Cert:\CurrentUser\My' `
    -FriendlyName 'LVP Word Add-in Localhost' `
    -NotAfter (Get-Date).AddYears(5) `
    -KeyExportPolicy Exportable `
    -KeySpec Signature

  # Xuat public cert PEM
  $certBytes = $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert)
  $certB64 = [Convert]::ToBase64String($certBytes, [Base64FormattingOptions]::InsertLineBreaks)
  $certPem = "-----BEGIN CERTIFICATE-----`r`n$certB64`r`n-----END CERTIFICATE-----`r`n"
  [System.IO.File]::WriteAllText($crtFile, $certPem, [System.Text.Encoding]::ASCII)

  # Xuat private key PKCS#8 PEM
  $rsa = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
  $keyBytes = $rsa.ExportPkcs8PrivateKey()
  $keyB64 = [Convert]::ToBase64String($keyBytes, [Base64FormattingOptions]::InsertLineBreaks)
  $keyPem = "-----BEGIN PRIVATE KEY-----`r`n$keyB64`r`n-----END PRIVATE KEY-----`r`n"
  [System.IO.File]::WriteAllText($keyFile, $keyPem, [System.Text.Encoding]::ASCII)

  # Tin cay chung chi trong CurrentUser\Root
  $rootStore = New-Object System.Security.Cryptography.X509Certificates.X509Store('Root', 'CurrentUser')
  $rootStore.Open('ReadWrite')
  $rootStore.Add($cert)
  $rootStore.Close()
}
Write-Host "[2/3] Da cau hinh chung chi HTTPS localhost tin cay." -ForegroundColor Green

# 3. Dang ky thu muc chia se & TrustedCatalog cho Microsoft Word
$manifestPath = Join-Path $ScriptDir 'manifest.xml'
$shareCreated = $false
try {
  cmd /c "net share $ShareName /delete /y" 2>$null | Out-Null
  $out = cmd /c "net share $ShareName=`"$ScriptDir`" /GRANT:Everyone,READ" 2>&1
  if ($LASTEXITCODE -eq 0) {
    $shareCreated = $true
  }
} catch {
  $shareCreated = $false
}

$catalogUrl = if ($shareCreated) { "\\$env:COMPUTERNAME\$ShareName" } else { $ScriptDir }

New-Item -Path $CatalogRegPath -Force | Out-Null
Set-ItemProperty -Path $CatalogRegPath -Name 'Id' -Value $AddinGuid -Type String
Set-ItemProperty -Path $CatalogRegPath -Name 'Url' -Value $catalogUrl -Type String
Set-ItemProperty -Path $CatalogRegPath -Name 'Flags' -Value 1 -Type DWord

# Them ca muc Developer sideload du phong
New-Item -Path $DevRegPath -Force | Out-Null
Set-ItemProperty -Path $DevRegPath -Name 'Manifest' -Value $manifestPath -Type String

Write-Host "[3/3] Da dang ky Word Add-in vao Windows Registry." -ForegroundColor Green
Write-Host ""
Write-Host "HOAN TAT! Cach mo trong Microsoft Word:" -ForegroundColor Yellow
Write-Host "  1. Chay file CHAY_HE_THONG.bat (de bat server https://localhost:3443)."
Write-Host "  2. Mo Microsoft Word -> Tab Insert (Chen) -> My Add-ins (Tien ich bo sung cua toi)"
Write-Host "     -> Chon tab 'SHARED FOLDER' (Thu muc dung chung) -> chon 'Tro Ly Van Ban AI'."
Write-Host "  3. Bam nut 'Mo Tro Ly AI' tren thanh Home de su dung ngay!"
Write-Host ""
