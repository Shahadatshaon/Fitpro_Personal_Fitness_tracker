# Windows installation fix (Node.js 26)

This project uses `better-sqlite3` 13.2.0, which supports Node.js 26.

1. Close VS Code and stop any running Node processes.
2. Reopen VS Code and open this project folder (the folder containing `package.json`).
3. In PowerShell, run:

```powershell
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
npm install
npm run dev
```

If Windows still reports EPERM, close VS Code, restart Windows, open the project folder again, and repeat the commands.

Open the frontend at http://127.0.0.1:5173. The API should respond at http://127.0.0.1:3001/api/health.

Do not expose this local app to the public internet; it currently has no authentication.
