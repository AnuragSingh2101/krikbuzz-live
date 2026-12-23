@echo off
cd "C:\Users\hp\OneDrive\Desktop\Krikbuzz Live\apps\server"
powershell -Command "corepack enable" >NUL 2>&1
npm install ws @types/ws --no-save 2>&1