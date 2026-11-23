# Adds INTERNET permission + dev-only cleartext HTTP (so the emulator can reach http://10.0.2.2:5000).
$p = Join-Path $PSScriptRoot 'android\app\src\main\AndroidManifest.xml'
$t = Get-Content $p -Raw
if ($t -notmatch 'usesCleartextTraffic') {
  $t = [regex]::Replace($t, '<application(?=\s)', '<application android:usesCleartextTraffic="true"', 1)
}
if ($t -notmatch 'android.permission.INTERNET') {
  $t = $t.Replace('<application', '<uses-permission android:name="android.permission.INTERNET"/>' + "`n    " + '<application')
}
Set-Content -Path $p -Value $t -NoNewline
