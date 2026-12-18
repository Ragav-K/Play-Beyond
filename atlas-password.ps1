$ErrorActionPreference='Stop'
$dir=New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\PlayBeyond"
$path="$dir\atlas.dpapi"
if(Test-Path $path){throw "Credential already exists"}
$listener=New-Object Net.HttpListener
$origin='http://127.0.0.1:3492'
$nonce=[guid]::NewGuid().ToString()
$listener.Prefixes.Add("$origin/")
$listener.Start()
try {
while($true){
$c=$listener.GetContext()
$r=$c.Request
$done=$false
$html="<title>Play Beyond Atlas setup</title><form method=post action='/$nonce'><label>Atlas password <input type=password name=pass autocomplete=off required minlength=12></label><button>Encrypt for Windows user</button></form>"
if($r.HttpMethod -eq 'POST' -and $r.RawUrl -eq "/$nonce" -and $r.Headers['Origin'] -eq $origin -and $r.ContentLength64 -lt 512){
$reader=New-Object IO.StreamReader($r.InputStream)
$value=[Net.WebUtility]::UrlDecode($reader.ReadToEnd().Substring(5))
if($value.Length -ge 12){
ConvertTo-SecureString -String $value -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $path -Encoding ASCII
$html="Encrypted Atlas password saved"
$done=$true
}}
$c.Response.Headers.Add('Cache-Control','no-store')
$c.Response.Headers.Add('X-Frame-Options','DENY')
$c.Response.ContentType='text/html'
$bytes=[Text.Encoding]::UTF8.GetBytes($html)
$c.Response.OutputStream.Write($bytes,0,$bytes.Length)
$c.Response.Close()
if($done){break}
}
}finally{$listener.Stop()}
