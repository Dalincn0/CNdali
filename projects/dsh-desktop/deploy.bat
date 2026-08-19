@echo off
REM ============================================================
REM  DeepSeek Harness 桌面版 - 一键部署脚本
REM  作用：创建无中文路径的 junction + 启动器 + 桌面快捷方式
REM  解决 Windows cmd.exe 无法处理中文路径导致的启动失败
REM ============================================================
chcp 65001 >nul

set "APP_DIR=D:\Hermes工作区\CNdali\projects\dsh-desktop"
set "JUNCTION=C:\dsh-app"
set "LAUNCHER_DIR=C:\dsh-desktop-launcher"
set "NODE_DIR=C:\Users\13944\AppData\Local\hermes\node"

echo [1/4] 创建 junction 链接...
if exist "%JUNCTION%" rmdir "%JUNCTION%" 2>nul
mklink /J "%JUNCTION%" "%APP_DIR%"

echo [2/4] 创建启动器...
if not exist "%LAUNCHER_DIR%" mkdir "%LAUNCHER_DIR%"
> "%LAUNCHER_DIR%\start.cmd" (
  echo @echo off
  echo chcp 65001 ^>nul
  echo set "PATH=%NODE_DIR%;%%PATH%%"
  echo title DeepSeek Harness
  echo %JUNCTION%\node_modules\electron\dist\electron.exe %JUNCTION%
)

echo [3/4] 创建桌面快捷方式...
powershell -ExecutionPolicy Bypass -Command ^
  "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\DeepSeek Harness.lnk');" ^
  "$s.TargetPath='%LAUNCHER_DIR%\start.cmd';" ^
  "$s.WorkingDirectory='%JUNCTION%';" ^
  "$s.IconLocation='%JUNCTION%\assets\icon.ico';" ^
  "$s.Description='DeepSeek Harness Desktop';" ^
  "$s.Save()"

echo [4/4] 完成！
echo.
echo 桌面已生成「DeepSeek Harness」快捷方式，双击即可启动。
pause
