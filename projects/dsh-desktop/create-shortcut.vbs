Set WshShell = CreateObject("WScript.Shell")
DesktopPath = WshShell.SpecialFolders("Desktop")

Set shortcut = WshShell.CreateShortcut(DesktopPath & "\DeepSeek Harness 桌面版.lnk")
shortcut.TargetPath = "D:\Hermes工作区\CNdali\projects\dsh-desktop\node_modules\electron\dist\electron.exe"
shortcut.Arguments = "D:\Hermes工作区\CNdali\projects\dsh-desktop"
shortcut.WorkingDirectory = "D:\Hermes工作区\CNdali\projects\dsh-desktop"
shortcut.IconLocation = "D:\Hermes工作区\CNdali\projects\dsh-desktop\assets\icon.ico"
shortcut.Description = "DeepSeek Harness Desktop"
shortcut.Save

WScript.Echo "Done: " & DesktopPath & "\DeepSeek Harness 桌面版.lnk"
