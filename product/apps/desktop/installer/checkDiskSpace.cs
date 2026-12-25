using System;
using System.IO;

internal static class checkDiskSpace
{
    private static int Main(string[] args)
    {
        if (args.Length != 2)
        {
            Console.Error.WriteLine("需要安装目录和最低可用字节数。");
            return 2;
        }
        try
        {
            long required;
            if (!Int64.TryParse(args[1], out required) || required <= 0)
            {
                Console.Error.WriteLine("最低可用字节数无效。");
                return 2;
            }
            string path = Path.GetFullPath(args[0]);
            string root = Path.GetPathRoot(path);
            if (String.IsNullOrEmpty(root)) throw new InvalidOperationException("无法确定安装磁盘。");
            var drive = new DriveInfo(root);
            if (!drive.IsReady)
            {
                Console.Error.WriteLine("安装磁盘当前不可用。");
                return 2;
            }
            if (drive.AvailableFreeSpace < required)
            {
                Console.Error.WriteLine("可用空间不足：" + drive.AvailableFreeSpace + " / " + required);
                return 1;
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
