# 创建桌面快捷方式
$desktop = [Environment]::GetFolderPath("Desktop")
$shortcutPath = "$desktop\DeepSeek Harness 桌面版.lnk"
$targetPath = "D:\Hermes工作区\CNdali\projects\dsh-desktop\node_modules\electron\dist\electron.exe"
$arguments = "D:\Hermes工作区\CNdali\projects\dsh-desktop"
$iconPath = "D:\Hermes工作区\CNdali\projects\dsh-desktop\assets\icon.ico"
$workingDir = "D:\Hermes工作区\CNdali\projects\dsh-desktop"

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $targetPath
$shortcut.Arguments = $arguments
$shortcut.WorkingDirectory = $workingDir
$shortcut.IconLocation = $iconPath
$shortcut.Description = "DeepSeek Harness 桌面版 - AI 智能体桌面客户端"
$shortcut.Save()

Write-Host "快捷方式已创建: $shortcutPath"
