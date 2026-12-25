using System;
using System.Collections.Generic;
using System.IO;
using System.Text.RegularExpressions;

internal static class checkInstallPath
{
    private static int Main(string[] args)
    {
        bool mustExist = false;
        string candidate = null;
        foreach (string argument in args)
        {
            if (argument == "--must-exist") mustExist = true;
            else if (candidate == null && !argument.StartsWith("--")) candidate = argument;
            else
            {
                Console.Error.WriteLine("安装路径检查参数无效。");
                return 2;
            }
        }
        if (candidate == null || !Regex.IsMatch(candidate, "^[a-zA-Z]:[\\\\/]")
            || candidate.IndexOfAny(new[] { '\r', '\n', '"', '\0' }) >= 0)
        {
            Console.Error.WriteLine("需要本机绝对安装路径。");
            return 2;
        }
        try
        {
            string full = Path.GetFullPath(candidate).TrimEnd('\\', '/');
            if (full.Length <= 3) throw new InvalidOperationException("不能将磁盘根目录作为安装目录。");
            string current = full;
            while (!String.IsNullOrEmpty(current))
            {
                try
                {
                    FileAttributes attributes = File.GetAttributes(current);
                    if ((attributes & FileAttributes.ReparsePoint) != 0)
                    {
                        Console.Error.WriteLine("安装路径不能经过符号链接或目录联接：" + current);
                        return 3;
                    }
                    if (current == full && (attributes & FileAttributes.Directory) == 0)
                    {
                        Console.Error.WriteLine("安装路径不是目录：" + full);
                        return 4;
                    }
                }
                catch (FileNotFoundException) { }
                catch (DirectoryNotFoundException) { }
                string parent = Path.GetDirectoryName(current);
                if (parent == null || String.Equals(parent, current, StringComparison.OrdinalIgnoreCase)) break;
                current = parent;
            }
            if (!Directory.Exists(full))
            {
                if (mustExist)
                {
                    Console.Error.WriteLine("安装目录不存在：" + full);
                    return 5;
                }
                return 0;
            }
            // 安装/卸载会递归删除或改写安装目录；任何链接/联接都会被整体拒绝。
            var pending = new Stack<string>();
            pending.Push(full);
            while (pending.Count > 0)
            {
                string directory = pending.Pop();
                foreach (string entry in Directory.EnumerateFileSystemEntries(directory))
                {
                    FileAttributes attributes;
                    try { attributes = File.GetAttributes(entry); }
                    catch (FileNotFoundException) { continue; }
                    catch (DirectoryNotFoundException) { continue; }
                    if ((attributes & FileAttributes.ReparsePoint) != 0)
                    {
                        Console.Error.WriteLine("安装目录内不能包含符号链接或目录联接：" + entry);
                        return 3;
                    }
                    if ((attributes & FileAttributes.Directory) != 0) pending.Push(entry);
                }
            }
            return 0;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine(error.Message);
            return 2;
        }
    }
}
