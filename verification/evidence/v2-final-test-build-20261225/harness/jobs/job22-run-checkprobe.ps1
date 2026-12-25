. 'C:\EVInput\scripts\guest-lib.ps1'
# R4 job22: run the installer's own WebView2 detection tool (unmodified build input copied
# read-only from toonflow/build/desktop/nsis/webview2) inside the guest for fast diagnosis.
$exe = 'C:\EVInput\scripts\wv2probe\checkWebView2.exe'
"sha256(checkWebView2.exe)=" + (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLower()
"sha256(WebView2Loader.dll)=" + (Get-FileHash -LiteralPath 'C:\EVInput\scripts\wv2probe\WebView2Loader.dll' -Algorithm SHA256).Hash.ToLower()
$out = & $exe --version-only 2>&1
$code = $LASTEXITCODE
"version-only exit=$code"
$out | ForEach-Object { "$_" }
"--- full startup probe"
$out2 = & $exe 2>&1
$code2 = $LASTEXITCODE
"probe exit=$code2"
$out2 | ForEach-Object { "$_" }
