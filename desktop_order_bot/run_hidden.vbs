' qoo10-order-alert : run the bot once without showing a console window.
' Called by Windows Task Scheduler every 5 minutes (task name: Pickle_Qoo10_Alert).
' Output is appended to logs\bot.log by run_once.bat /silent.
Option Explicit

Dim fso, sh, dir, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

dir = fso.GetParentFolderName(WScript.ScriptFullName)
If Not fso.FileExists(dir & "\run_once.bat") Then
  WScript.Quit 1
End If

sh.CurrentDirectory = dir
cmd = Chr(34) & dir & "\run_once.bat" & Chr(34) & " /silent"
sh.Run cmd, 0, True
