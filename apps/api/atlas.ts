import { execFileSync } from "node:child_process";
export function atlasUri(host: string) {
  if (host !== "playbeyond.qijv88p.mongodb.net")
    throw Error("Unexpected Atlas hostname");
  const password = execFileSync(
    process.env.SystemRoot +
      "\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      `
 $ErrorActionPreference='Stop'
 Import-Module "$PSHOME\\Modules\\Microsoft.PowerShell.Security\\Microsoft.PowerShell.Security.psd1"
 $secure=Get-Content -LiteralPath "$env:LOCALAPPDATA\\PlayBeyond\\atlas.dpapi" | ConvertTo-SecureString
 [Console]::Write([Net.NetworkCredential]::new('', $secure).Password)
 `,
    ],
    { encoding: "utf8", windowsHide: true },
  );
  if (!password) throw Error("Atlas password unavailable");
  return (
    "mongodb+srv://play_beyond_app:" +
    encodeURIComponent(password) +
    "@" +
    host +
    "/play_beyond?authSource=admin&retryWrites=true&w=majority&appName=PlayBeyond"
  );
}
