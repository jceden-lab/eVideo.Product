. 'C:\EVInput\scripts\guest-lib.ps1'
New-Item -ItemType Directory -Path 'C:\EVProjects\r4-demo-project' -Force | Out-Null
"created: " + (Test-Path 'C:\EVProjects\r4-demo-project')
"items: " + @(Get-ChildItem 'C:\EVProjects\r4-demo-project' -Force).Count
