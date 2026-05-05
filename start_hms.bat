@echo off
echo Starting Hospital Management System...

echo Starting Backend Server...
start cmd /k "cd server && npm start"

echo Starting Frontend Client...
start cmd /k "cd client && npm run dev"

echo Both client and server are starting in new command windows.
