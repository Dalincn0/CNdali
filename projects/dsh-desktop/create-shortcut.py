"""
Create desktop shortcut for DSH Desktop.
Run: python create-shortcut.py
"""

import os
import winshell
from win32com.client import Dispatch

def create_shortcut():
    """Create a desktop shortcut."""
    desktop = winshell.desktop()
    shortcut_path = os.path.join(desktop, "DeepSeek Harness 桌面版.lnk")

    # Get the path to electron.exe
    app_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    electron_exe = os.path.join(app_dir, "node_modules", "electron", "dist", "electron.exe")
    app_js = os.path.join(app_dir, "src", "main", "index.js")
    icon_path = os.path.join(app_dir, "assets", "icon.ico")

    # Create shortcut
    shell = Dispatch('WScript.Shell')
    shortcut = shell.CreateShortCut(shortcut_path)
    shortcut.Targetpath = electron_exe
    shortcut.Arguments = f'"{app_dir}"'
    shortcut.WorkingDirectory = app_dir
    shortcut.IconLocation = icon_path
    shortcut.Description = "DeepSeek Harness 桌面版 - AI 智能体桌面客户端"
    shortcut.save()

    print(f"快捷方式已创建: {shortcut_path}")

if __name__ == '__main__':
    create_shortcut()
