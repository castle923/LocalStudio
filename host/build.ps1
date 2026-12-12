$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot\..").Path
$sdk="$env:LOCALAPPDATA\LocalStudio\host\sdk"
if (!(Test-Path -LiteralPath "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
 $dir=Split-Path $sdk; [IO.Directory]::CreateDirectory($dir)|Out-Null
 $zip=Join-Path $dir 'sdk.zip'
 Invoke-WebRequest 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4370.26/microsoft.web.webview2.1.0.4370.26.nupkg' -OutFile $zip
 if ((Get-FileHash -LiteralPath $zip).Hash -ne '1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4') {throw 'SDK hash mismatch'}
 Expand-Archive -LiteralPath $zip -DestinationPath $sdk
}
$dlls=@('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')
foreach($dll in $dlls){Copy-Item -Force -LiteralPath "$sdk\lib\net462\$dll" -Destination "$root\$dll"}
Copy-Item -Force -LiteralPath "$sdk\runtimes\win-x64\native\WebView2Loader.dll" -Destination "$root\WebView2Loader.dll"
$cc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$args2=@('/nologo','/utf8output','/codepage:65001','/target:winexe','/platform:x64',"/out:$root\LocalStudio.exe",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll',"/r:$root\$($dlls[0])","/r:$root\$($dlls[1])")
if(Test-Path -LiteralPath "$PSScriptRoot\studio.ico"){$args2+="/win32icon:$PSScriptRoot\studio.ico"}
& $cc @args2 "$PSScriptRoot\Studio.cs"
if($LASTEXITCODE -ne 0){throw 'Host build failed'}
