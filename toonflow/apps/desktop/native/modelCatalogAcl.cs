using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Web.Script.Serialization;

internal static class modelCatalogAcl
{
    private const uint sddlRevision1 = 1;
    private const int errorFileNotFound = 2;
    private const int errorInsufficientBuffer = 122;
    private const int errorAlreadyExists = 183;
    private const int errorNoToken = 1008;
    private const uint waitObject0 = 0;
    private const uint waitAbandoned = 128;
    private const uint tokenQuery = 0x0008;
    private const uint tokenDuplicate = 0x0002;
    private const uint seFileObject = 1;
    private const uint readControl = 0x00020000;
    private const uint writeDac = 0x00040000;
    private const uint writeOwner = 0x00080000;
    private const uint ownerSecurityInformation = 0x00000001;
    private const uint groupSecurityInformation = 0x00000002;
    private const uint daclSecurityInformation = 0x00000004;
    private const uint fileAllAccess = 0x001F01FF;
    private const uint genericRead = 0x80000000;
    private const uint genericWrite = 0x40000000;
    private const uint fileFlagBackupSemantics = 0x02000000;
    private const uint fileFlagOpenReparsePoint = 0x00200000;
    private const uint openExisting = 3;
    private static readonly IntPtr invalidHandleValue = new IntPtr(-1);
    private static readonly JavaScriptSerializer serializer = new JavaScriptSerializer();
    private static readonly UTF8Encoding utf8 = new UTF8Encoding(false, true);
    private static readonly SecurityIdentifier systemSid = new SecurityIdentifier(WellKnownSidType.LocalSystemSid, null);
    private static readonly SecurityIdentifier administratorsSid = new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid, null);

    [StructLayout(LayoutKind.Sequential)]
    private struct SecurityAttributes
    {
        public int Length;
        public IntPtr SecurityDescriptor;
        public int InheritHandle;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct SidAndAttributes
    {
        public IntPtr Sid;
        public uint Attributes;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct TokenUser
    {
        public SidAndAttributes User;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Luid
    {
        public uint LowPart;
        public int HighPart;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct LuidAndAttributes
    {
        public Luid Luid;
        public uint Attributes;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct PrivilegeSet
    {
        public uint PrivilegeCount;
        public uint Control;
        public LuidAndAttributes Privilege;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct GenericMapping
    {
        public uint GenericRead;
        public uint GenericWrite;
        public uint GenericExecute;
        public uint GenericAll;
    }

    private sealed class AclFailure : Exception
    {
        private readonly string code;
        public AclFailure(string code) : base(code) { this.code = code; }
        public string Code { get { return code; } }
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CreateDirectoryW(string path, IntPtr securityAttributes);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateFileW(
        string fileName,
        uint desiredAccess,
        uint shareMode,
        IntPtr securityAttributes,
        uint creationDisposition,
        uint flagsAndAttributes,
        IntPtr templateFile);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseHandle(IntPtr handle);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr LocalFree(IntPtr memory);

    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool ConvertStringSecurityDescriptorToSecurityDescriptorW(
        string stringSecurityDescriptor,
        uint stringSecurityDescriptorRevision,
        out IntPtr securityDescriptor,
        IntPtr securityDescriptorSize);

    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetSecurityDescriptorControl(
        IntPtr securityDescriptor,
        out ushort control,
        out uint revision);

    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetAce(IntPtr acl, uint aceIndex, out IntPtr ace);

    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern uint GetNamedSecurityInfoW(
        string objectName,
        uint objectType,
        uint securityInfo,
        out IntPtr owner,
        out IntPtr group,
        out IntPtr dacl,
        out IntPtr sacl,
        out IntPtr securityDescriptor);

    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool OpenProcessToken(IntPtr processHandle, uint desiredAccess, out IntPtr tokenHandle);

    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool OpenThreadToken(IntPtr threadHandle, uint desiredAccess, bool openAsSelf, out IntPtr tokenHandle);

    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool DuplicateTokenEx(
        IntPtr existingToken,
        uint desiredAccess,
        IntPtr tokenAttributes,
        int impersonationLevel,
        int tokenType,
        out IntPtr newToken);

    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetTokenInformation(
        IntPtr tokenHandle,
        int tokenInformationClass,
        IntPtr tokenInformation,
        uint tokenInformationLength,
        out uint returnLength);

    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool AccessCheck(
        IntPtr securityDescriptor,
        IntPtr clientToken,
        uint desiredAccess,
        ref GenericMapping genericMapping,
        IntPtr privilegeSet,
        ref uint privilegeSetLength,
        out uint grantedAccess,
        [MarshalAs(UnmanagedType.Bool)] out bool accessStatus);

    [DllImport("advapi32.dll")]
    private static extern void MapGenericMask(ref uint accessMask, ref GenericMapping genericMapping);

    [DllImport("kernel32.dll")]
    private static extern IntPtr GetCurrentProcess();

    [DllImport("kernel32.dll")]
    private static extern IntPtr GetCurrentThread();

    private static void writeResult(object value)
    {
        Console.Out.Write(serializer.Serialize(value));
        Console.Out.Flush();
    }

    private static Dictionary<string, object> record(object value)
    {
        var result = value as Dictionary<string, object>;
        if (result == null) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        return result;
    }

    private static string text(Dictionary<string, object> value, string name, bool optional = false)
    {
        object raw;
        if (!value.TryGetValue(name, out raw))
        {
            if (optional) return null;
            throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        }
        var result = raw as string;
        if (result == null || String.IsNullOrWhiteSpace(result)) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        return result;
    }

    private static string fullPath(string value)
    {
        if (String.IsNullOrWhiteSpace(value) || !Path.IsPathRooted(value))
            throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        try
        {
            var path = Path.GetFullPath(value).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            if (path.StartsWith(@"\\", StringComparison.Ordinal) || path.Length < 3 || path[1] != ':')
                throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
            return path;
        }
        catch (AclFailure) { throw; }
        catch { throw new AclFailure("CATALOG_SECURITY_PATH_INVALID"); }
    }

    private static bool samePath(string left, string right)
    {
        return String.Equals(
            Path.GetFullPath(left).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar),
            Path.GetFullPath(right).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar),
            StringComparison.OrdinalIgnoreCase);
    }

    private static bool inside(string candidate, string parent)
    {
        var left = Path.GetFullPath(candidate).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        var right = Path.GetFullPath(parent).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        return left.Length > right.Length
            && left.StartsWith(right + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
    }

    private static bool isReparse(string path)
    {
        if (!File.Exists(path) && !Directory.Exists(path)) return false;
        return (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0;
    }

    private static void requirePlainDirectory(string path, bool mustExist)
    {
        if (!Directory.Exists(path))
        {
            if (mustExist) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
            return;
        }
        if (isReparse(path)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
    }

    private static void requirePlainFile(string path)
    {
        if (!File.Exists(path)) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        if (isReparse(path)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
    }

    private static SecurityIdentifier currentUser()
    {
        using (var identity = WindowsIdentity.GetCurrent(TokenAccessLevels.Query))
        {
            if (identity.User == null) throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");
            return identity.User;
        }
    }

    private static void requirePrimaryIdentity()
    {
        IntPtr threadToken = IntPtr.Zero;
        if (OpenThreadToken(GetCurrentThread(), tokenQuery, true, out threadToken))
        {
            CloseHandle(threadToken);
            throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");
        }
        if (Marshal.GetLastWin32Error() != errorNoToken)
            throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");
    }

    private static string localAppData()
    {
        var value = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (String.IsNullOrWhiteSpace(value)) value = Environment.GetEnvironmentVariable("LOCALAPPDATA");
        if (String.IsNullOrWhiteSpace(value)) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        return fullPath(value);
    }

    private static DirectorySecurity directorySecurity(SecurityIdentifier user)
    {
        var security = new DirectorySecurity();
        security.SetAccessRuleProtection(true, false);
        security.SetOwner(user);
        var inheritance = InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit;
        security.AddAccessRule(new FileSystemAccessRule(user, FileSystemRights.FullControl, inheritance, PropagationFlags.None, AccessControlType.Allow));
        security.AddAccessRule(new FileSystemAccessRule(systemSid, FileSystemRights.FullControl, inheritance, PropagationFlags.None, AccessControlType.Allow));
        security.AddAccessRule(new FileSystemAccessRule(administratorsSid, FileSystemRights.FullControl, inheritance, PropagationFlags.None, AccessControlType.Allow));
        return security;
    }

    private static FileSecurity fileSecurity(SecurityIdentifier user)
    {
        var security = new FileSecurity();
        security.SetAccessRuleProtection(true, false);
        security.SetOwner(user);
        security.AddAccessRule(new FileSystemAccessRule(user, FileSystemRights.FullControl, AccessControlType.Allow));
        security.AddAccessRule(new FileSystemAccessRule(systemSid, FileSystemRights.FullControl, AccessControlType.Allow));
        security.AddAccessRule(new FileSystemAccessRule(administratorsSid, FileSystemRights.FullControl, AccessControlType.Allow));
        return security;
    }

    private static void createDirectorySecure(string path, SecurityIdentifier user)
    {
        if (Directory.Exists(path))
        {
            requirePlainDirectory(path, true);
            return;
        }
        var security = directorySecurity(user);
        var sddl = security.GetSecurityDescriptorSddlForm(
            AccessControlSections.Owner | AccessControlSections.Group | AccessControlSections.Access);
        IntPtr descriptor = IntPtr.Zero;
        IntPtr attributes = IntPtr.Zero;
        try
        {
            if (!ConvertStringSecurityDescriptorToSecurityDescriptorW(sddl, sddlRevision1, out descriptor, IntPtr.Zero))
                throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
            var value = new SecurityAttributes
            {
                Length = Marshal.SizeOf(typeof(SecurityAttributes)),
                SecurityDescriptor = descriptor,
                InheritHandle = 0,
            };
            attributes = Marshal.AllocHGlobal(value.Length);
            Marshal.StructureToPtr(value, attributes, false);
            if (!CreateDirectoryW(path, attributes))
            {
                var error = Marshal.GetLastWin32Error();
                if (error != errorAlreadyExists) throw new AclFailure("CATALOG_SECURITY_UNAVAILABLE");
            }
        }
        finally
        {
            if (attributes != IntPtr.Zero) Marshal.FreeHGlobal(attributes);
            if (descriptor != IntPtr.Zero) LocalFree(descriptor);
        }
        if (!Directory.Exists(path)) throw new AclFailure("CATALOG_SECURITY_UNAVAILABLE");
        requirePlainDirectory(path, true);
    }

    private static void applyDirectoryAcl(string path, SecurityIdentifier user)
    {
        var security = directorySecurity(user);
        new DirectoryInfo(path).SetAccessControl(security);
    }

    private static void applyFileAcl(string path, SecurityIdentifier user)
    {
        var security = fileSecurity(user);
        new FileInfo(path).SetAccessControl(security);
    }

    private static bool allowedSid(SecurityIdentifier sid, SecurityIdentifier user)
    {
        return sid == user || sid == systemSid || sid == administratorsSid;
    }

    private static void verifyOwnerAndRules(string path, SecurityIdentifier user, bool directory)
    {
        FileSystemSecurity security = directory
            ? (FileSystemSecurity)Directory.GetAccessControl(path, AccessControlSections.Owner | AccessControlSections.Access)
            : (FileSystemSecurity)File.GetAccessControl(path, AccessControlSections.Owner | AccessControlSections.Access);
        var owner = security.GetOwner(typeof(SecurityIdentifier)) as SecurityIdentifier;
        if (owner == null || owner != user) throw new AclFailure("CATALOG_SECURITY_OWNER_INVALID");
        if (directory && !security.AreAccessRulesProtected) throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
        var requiredSubjects = new HashSet<SecurityIdentifier> { user, systemSid, administratorsSid };
        var verifiedSubjects = new HashSet<SecurityIdentifier>();
        foreach (FileSystemAccessRule rule in security.GetAccessRules(true, true, typeof(SecurityIdentifier)))
        {
            var sid = rule.IdentityReference as SecurityIdentifier;
            if (sid == null || !allowedSid(sid, user)) throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
            if (rule.AccessControlType != AccessControlType.Allow) throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
            if ((rule.FileSystemRights & FileSystemRights.FullControl) != FileSystemRights.FullControl)
                throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
            if (directory && (rule.InheritanceFlags & (InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit))
                != (InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit))
                throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
            verifiedSubjects.Add(sid);
        }
        if (!verifiedSubjects.SetEquals(requiredSubjects)) throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
    }

    private static SecurityIdentifier tokenUser(IntPtr token)
    {
        uint needed;
        GetTokenInformation(token, 1, IntPtr.Zero, 0, out needed);
        if (needed == 0 || needed > 1024 * 1024) throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");
        var buffer = Marshal.AllocHGlobal((int)needed);
        try
        {
            if (!GetTokenInformation(token, 1, buffer, needed, out needed))
                throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");
            var info = (TokenUser)Marshal.PtrToStructure(buffer, typeof(TokenUser));
            return new SecurityIdentifier(info.User.Sid);
        }
        finally { Marshal.FreeHGlobal(buffer); }
    }

    private static void verifyAccess(
        string path,
        bool directory,
        SecurityIdentifier expectedUser,
        uint desiredAccess,
        uint openAccess,
        bool requireProtectedDacl)
    {
        IntPtr threadToken = IntPtr.Zero;
        if (OpenThreadToken(GetCurrentThread(), tokenQuery, true, out threadToken))
        {
            CloseHandle(threadToken);
            throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");
        }
        var threadError = Marshal.GetLastWin32Error();
        if (threadError != errorNoToken) throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");

        IntPtr processToken = IntPtr.Zero;
        IntPtr impersonationToken = IntPtr.Zero;
        IntPtr securityDescriptor = IntPtr.Zero;
        var privilegeSet = IntPtr.Zero;
        try
        {
            if (!OpenProcessToken(GetCurrentProcess(), tokenQuery | tokenDuplicate, out processToken))
                throw new AclFailure("CATALOG_SECURITY_ACCESS_DENIED");
            if (tokenUser(processToken) != expectedUser)
                throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");
            if (!DuplicateTokenEx(processToken, tokenQuery, IntPtr.Zero, 2, 2, out impersonationToken))
                throw new AclFailure("CATALOG_SECURITY_ACCESS_DENIED");
            if (tokenUser(impersonationToken) != expectedUser)
                throw new AclFailure("CATALOG_SECURITY_IDENTITY_MISMATCH");

            IntPtr owner, group, dacl, sacl;
            var result = GetNamedSecurityInfoW(
                path,
                seFileObject,
                ownerSecurityInformation | groupSecurityInformation | daclSecurityInformation,
                out owner,
                out group,
                out dacl,
                out sacl,
                out securityDescriptor);
            if (result != 0) throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");

            ushort control;
            uint revision;
            if (!GetSecurityDescriptorControl(securityDescriptor, out control, out revision))
                throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");
            if (directory && requireProtectedDacl && (control & 0x1000) == 0)
                throw new AclFailure("CATALOG_SECURITY_DACL_INVALID");

            var mapping = new GenericMapping
            {
                GenericRead = 0x00120089,
                GenericWrite = 0x00120116,
                GenericExecute = 0x001200A0,
                GenericAll = fileAllAccess,
            };
            MapGenericMask(ref desiredAccess, ref mapping);

            uint tokenInfoLength;
            GetTokenInformation(impersonationToken, 3, IntPtr.Zero, 0, out tokenInfoLength);
            if (tokenInfoLength == 0 || tokenInfoLength > 1024 * 1024)
                throw new AclFailure("CATALOG_SECURITY_ACCESS_DENIED");
            IntPtr tokenInfo = Marshal.AllocHGlobal((int)tokenInfoLength);
            uint privilegeCount;
            try
            {
                if (!GetTokenInformation(impersonationToken, 3, tokenInfo, tokenInfoLength, out tokenInfoLength))
                    throw new AclFailure("CATALOG_SECURITY_ACCESS_DENIED");
                privilegeCount = (uint)Marshal.ReadInt32(tokenInfo);
            }
            finally { Marshal.FreeHGlobal(tokenInfo); }

            var privilegeSize = Math.Max(
                32,
                Marshal.SizeOf(typeof(PrivilegeSet))
                + checked((int)Math.Min(privilegeCount, 64)) * Marshal.SizeOf(typeof(LuidAndAttributes)));
            privilegeSet = Marshal.AllocHGlobal(privilegeSize);
            for (var index = 0; index < privilegeSize; index++) Marshal.WriteByte(privilegeSet, index, 0);
            uint privilegeLength = (uint)privilegeSize;
            uint grantedAccess;
            bool accessStatus;
            var accessResult = AccessCheck(
                securityDescriptor,
                impersonationToken,
                desiredAccess,
                ref mapping,
                privilegeSet,
                ref privilegeLength,
                out grantedAccess,
                out accessStatus);
            if (!accessResult && Marshal.GetLastWin32Error() == errorInsufficientBuffer)
            {
                Marshal.FreeHGlobal(privilegeSet);
                privilegeSet = Marshal.AllocHGlobal((int)privilegeLength);
                for (var index = 0; index < privilegeLength; index++) Marshal.WriteByte(privilegeSet, index, 0);
                accessResult = AccessCheck(
                    securityDescriptor,
                    impersonationToken,
                    desiredAccess,
                    ref mapping,
                    privilegeSet,
                    ref privilegeLength,
                    out grantedAccess,
                    out accessStatus);
            }
            if (!accessResult || !accessStatus || (grantedAccess & desiredAccess) != desiredAccess)
                throw new AclFailure("CATALOG_SECURITY_ACCESS_DENIED");

            var handle = CreateFileW(
                path,
                openAccess,
                0x00000007,
                IntPtr.Zero,
                openExisting,
                directory ? fileFlagBackupSemantics | fileFlagOpenReparsePoint : fileFlagOpenReparsePoint,
                IntPtr.Zero);
            if (handle == invalidHandleValue)
            {
                throw new AclFailure("CATALOG_SECURITY_ACCESS_DENIED");
            }
            CloseHandle(handle);
        }
        finally
        {
            if (privilegeSet != IntPtr.Zero) Marshal.FreeHGlobal(privilegeSet);
            if (securityDescriptor != IntPtr.Zero) LocalFree(securityDescriptor);
            if (impersonationToken != IntPtr.Zero) CloseHandle(impersonationToken);
            if (processToken != IntPtr.Zero) CloseHandle(processToken);
        }
    }

    private static void verifyPath(string path, SecurityIdentifier user, bool directory)
    {
        if (directory)
        {
            if (!Directory.Exists(path)) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
            if (isReparse(path)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
        }
        else requirePlainFile(path);
        verifyOwnerAndRules(path, user, directory);
        verifyAccess(path, directory, user, fileAllAccess, genericRead | genericWrite, true);
    }

    private static void verifyRepairableDirectory(string path, SecurityIdentifier user, string errorCode)
    {
        requirePlainDirectory(path, true);
        var security = Directory.GetAccessControl(path, AccessControlSections.Owner | AccessControlSections.Access);
        var owner = security.GetOwner(typeof(SecurityIdentifier)) as SecurityIdentifier;
        if (owner == null || (owner != user && owner != administratorsSid))
            throw new AclFailure(errorCode);
        foreach (FileSystemAccessRule rule in security.GetAccessRules(true, true, typeof(SecurityIdentifier)))
        {
            if ((rule.IdentityReference as SecurityIdentifier) == null) throw new AclFailure(errorCode);
        }
        var requiredAccess = readControl | writeDac;
        if (owner != user) requiredAccess |= writeOwner;
        try
        {
            verifyAccess(path, true, user, requiredAccess, requiredAccess, false);
        }
        catch (AclFailure)
        {
            throw new AclFailure(errorCode);
        }
    }

    private static bool allowedCatalogEntry(string name)
    {
        return name.Equals("backups", StringComparison.OrdinalIgnoreCase)
            || name.Equals("modelCatalog.sqlite", StringComparison.OrdinalIgnoreCase)
            || name.Equals("modelCatalog.sqlite-wal", StringComparison.OrdinalIgnoreCase)
            || name.Equals("modelCatalog.sqlite-shm", StringComparison.OrdinalIgnoreCase)
            || name.Equals("catalog-migration.json", StringComparison.OrdinalIgnoreCase)
            || name.StartsWith(".migration-", StringComparison.OrdinalIgnoreCase)
            || name.StartsWith(".write-", StringComparison.OrdinalIgnoreCase);
    }

    private static void checkCatalogContent(string catalogDirectory)
    {
        foreach (var child in Directory.GetFileSystemEntries(catalogDirectory))
        {
            var name = Path.GetFileName(child);
            if (!allowedCatalogEntry(name)) throw new AclFailure("CATALOG_DIRECTORY_NOT_DEDICATED");
            if (isReparse(child)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
        }
        var backup = Path.Combine(catalogDirectory, "backups");
        if (!Directory.Exists(backup)) return;
        foreach (var child in Directory.GetFileSystemEntries(backup))
        {
            var name = Path.GetFileName(child);
            if (Directory.Exists(child))
            {
                if (!name.StartsWith("migration-", StringComparison.OrdinalIgnoreCase))
                    throw new AclFailure("CATALOG_DIRECTORY_NOT_DEDICATED");
                foreach (var descendant in Directory.GetFileSystemEntries(child))
                {
                    if (!File.Exists(descendant) || !descendant.EndsWith(".sqlite", StringComparison.OrdinalIgnoreCase)
                        || isReparse(descendant))
                        throw new AclFailure("CATALOG_DIRECTORY_NOT_DEDICATED");
                }
            }
            else if (!(name.StartsWith("modelCatalog-v1-", StringComparison.OrdinalIgnoreCase)
                || name.StartsWith("modelCatalog-snapshot-", StringComparison.OrdinalIgnoreCase))
                || !name.EndsWith(".sqlite", StringComparison.OrdinalIgnoreCase)
                || isReparse(child))
            {
                throw new AclFailure("CATALOG_DIRECTORY_NOT_DEDICATED");
            }
        }
    }

    private static void checkDefaultParents(string eVideoRoot, string dataRoot, SecurityIdentifier user)
    {
        if (Directory.Exists(eVideoRoot))
        {
            verifyRepairableDirectory(eVideoRoot, user, "CATALOG_DEFAULT_PARENT_NOT_DEDICATED");
            foreach (var child in Directory.GetFileSystemEntries(eVideoRoot))
            {
                if (!Directory.Exists(child) || !Path.GetFileName(child).Equals("data", StringComparison.OrdinalIgnoreCase)
                    || isReparse(child))
                    throw new AclFailure("CATALOG_DEFAULT_PARENT_NOT_DEDICATED");
            }
        }
        if (Directory.Exists(dataRoot))
        {
            verifyRepairableDirectory(dataRoot, user, "CATALOG_DEFAULT_PARENT_NOT_DEDICATED");
            foreach (var child in Directory.GetFileSystemEntries(dataRoot))
            {
                var name = Path.GetFileName(child);
                if (isReparse(child))
                    throw new AclFailure("CATALOG_DEFAULT_PARENT_NOT_DEDICATED");
                // ACT: 正式用户资料与模型目录共用默认数据根；手动测试资料只由编译期开关启用。
                if (Directory.Exists(child))
                {
                    if (!name.Equals("localModelCatalog", StringComparison.OrdinalIgnoreCase))
                        throw new AclFailure("CATALOG_DEFAULT_PARENT_NOT_DEDICATED");
                }
                else if (!File.Exists(child)
                    || (!name.Equals("user-profile.json", StringComparison.OrdinalIgnoreCase)
                        && !name.Equals("manual-test-profile.json", StringComparison.OrdinalIgnoreCase)))
                    throw new AclFailure("CATALOG_DEFAULT_PARENT_NOT_DEDICATED");
            }
        }
    }

    private static bool dangerousRights(FileSystemRights rights)
    {
        const FileSystemRights dangerous =
            FileSystemRights.Delete
            | FileSystemRights.DeleteSubdirectoriesAndFiles
            | FileSystemRights.WriteData
            | FileSystemRights.AppendData
            | FileSystemRights.WriteExtendedAttributes
            | FileSystemRights.WriteAttributes
            | FileSystemRights.ChangePermissions
            | FileSystemRights.TakeOwnership;
        return (rights & dangerous) != 0;
    }

    private static void checkCustomParent(string root, SecurityIdentifier user)
    {
        if (!Directory.Exists(root)) throw new AclFailure("CATALOG_CUSTOM_PARENT_UNSAFE");
        if (isReparse(root)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
        var current = root;
        while (!String.IsNullOrEmpty(current))
        {
            if (isReparse(current)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
            // ACT: 盘符根目录是操作系统信任边界；其全局创建权限不代表可删除或替换受保护叶目录。
            if (samePath(current, Path.GetPathRoot(current))) break;
            var security = Directory.GetAccessControl(current, AccessControlSections.Access);
            foreach (FileSystemAccessRule rule in security.GetAccessRules(true, true, typeof(SecurityIdentifier)))
            {
                var sid = rule.IdentityReference as SecurityIdentifier;
                if (sid == null || !allowedSid(sid, user))
                {
                    if (rule.AccessControlType == AccessControlType.Allow && dangerousRights(rule.FileSystemRights))
                        throw new AclFailure("CATALOG_CUSTOM_PARENT_UNSAFE");
                }
            }
            var parent = Directory.GetParent(current);
            if (parent == null || samePath(parent.FullName, current)) break;
            current = parent.FullName;
        }
    }

    private static void ensureDefault(Dictionary<string, object> request, SecurityIdentifier user)
    {
        var configuredLocalAppData = text(request, "localAppDataRoot", true);
        var local = configuredLocalAppData == null ? localAppData() : fullPath(configuredLocalAppData);
        requirePlainDirectory(local, true);
        var eVideo = Path.Combine(local, "eVideo");
        var data = Path.Combine(eVideo, "data");
        var catalog = fullPath(text(request, "catalogDirectory"));
        var backup = fullPath(text(request, "backupDirectory"));
        if (!samePath(catalog, Path.Combine(data, "localModelCatalog"))
            || !samePath(backup, Path.Combine(catalog, "backups")))
            throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        checkDefaultParents(eVideo, data, user);
        if (Directory.Exists(catalog))
            verifyRepairableDirectory(catalog, user, "CATALOG_DIRECTORY_NOT_DEDICATED");
        createDirectorySecure(eVideo, user);
        createDirectorySecure(data, user);
        createDirectorySecure(catalog, user);
        checkCatalogContent(catalog);
        if (Directory.Exists(backup))
            verifyRepairableDirectory(backup, user, "CATALOG_DIRECTORY_NOT_DEDICATED");
        createDirectorySecure(backup, user);
        applyDirectoryAcl(eVideo, user);
        applyDirectoryAcl(data, user);
        applyDirectoryAcl(catalog, user);
        applyDirectoryAcl(backup, user);
        foreach (var child in Directory.GetFileSystemEntries(catalog))
        {
            if (isReparse(child)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
            if (Directory.Exists(child))
            {
                applyDirectoryAcl(child, user);
                foreach (var descendant in Directory.GetFileSystemEntries(child))
                {
                    if (isReparse(descendant)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
                    if (Directory.Exists(descendant))
                    {
                        applyDirectoryAcl(descendant, user);
                        foreach (var file in Directory.GetFiles(descendant))
                        {
                            requirePlainFile(file);
                            applyFileAcl(file, user);
                        }
                    }
                    else
                    {
                        requirePlainFile(descendant);
                        applyFileAcl(descendant, user);
                    }
                }
            }
            else
            {
                requirePlainFile(child);
                applyFileAcl(child, user);
            }
        }
        verifyPath(eVideo, user, true);
        verifyPath(data, user, true);
        verifyPath(catalog, user, true);
        verifyPath(backup, user, true);
    }

    private static void ensureCustom(Dictionary<string, object> request, SecurityIdentifier user)
    {
        var root = fullPath(text(request, "userDataRoot"));
        var catalog = fullPath(text(request, "catalogDirectory"));
        var backup = fullPath(text(request, "backupDirectory"));
        if (!samePath(catalog, Path.Combine(root, "localModelCatalog"))
            || !samePath(backup, Path.Combine(catalog, "backups")))
            throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        checkCustomParent(root, user);
        if (Directory.Exists(catalog))
        {
            verifyRepairableDirectory(catalog, user, "CATALOG_DIRECTORY_NOT_DEDICATED");
            checkCatalogContent(catalog);
        }
        createDirectorySecure(catalog, user);
        if (Directory.Exists(backup))
            verifyRepairableDirectory(backup, user, "CATALOG_DIRECTORY_NOT_DEDICATED");
        createDirectorySecure(backup, user);
        checkCatalogContent(catalog);
        applyDirectoryAcl(catalog, user);
        applyDirectoryAcl(backup, user);
        foreach (var child in Directory.GetFileSystemEntries(catalog))
        {
            if (samePath(child, backup)) continue;
            if (isReparse(child)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
            if (Directory.Exists(child))
            {
                applyDirectoryAcl(child, user);
                foreach (var file in Directory.GetFiles(child))
                {
                    requirePlainFile(file);
                    applyFileAcl(file, user);
                }
            }
            else
            {
                requirePlainFile(child);
                applyFileAcl(child, user);
            }
        }
        verifyPath(catalog, user, true);
        verifyPath(backup, user, true);
    }

    private static object inspectPaths(Dictionary<string, object> request, SecurityIdentifier user)
    {
        var paths = request.ContainsKey("paths") ? request["paths"] as object[] : null;
        if (paths == null || paths.Length == 0 || paths.Length > 32)
            throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        var items = new List<object>();
        foreach (var raw in paths)
        {
            var input = raw as string;
            if (input == null) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
            var path = fullPath(input);
            var directory = Directory.Exists(path);
            var exists = directory || File.Exists(path);
            SecurityIdentifier owner = null;
            if (exists)
            {
                FileSystemSecurity security = directory
                    ? (FileSystemSecurity)Directory.GetAccessControl(path, AccessControlSections.Owner)
                    : (FileSystemSecurity)File.GetAccessControl(path, AccessControlSections.Owner);
                owner = security.GetOwner(typeof(SecurityIdentifier)) as SecurityIdentifier;
            }
            items.Add(new Dictionary<string, object>
            {
                { "path", path },
                { "exists", exists },
                { "directory", directory },
                { "reparsePoint", exists && isReparse(path) },
                { "ownerSid", owner == null ? null : owner.Value },
                { "currentUserSid", user.Value },
            });
        }
        return items;
    }

    private static void secureTree(string root, string path, SecurityIdentifier user)
    {
        root = fullPath(root);
        path = fullPath(path);
        if (!samePath(path, root) && !inside(path, root)) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        requirePlainDirectory(path, true);
        applyDirectoryAcl(path, user);
        foreach (var child in Directory.GetFileSystemEntries(path))
        {
            if (isReparse(child)) throw new AclFailure("CATALOG_SECURITY_REPARSE_POINT");
            if (Directory.Exists(child))
            {
                secureTree(root, child, user);
            }
            else
            {
                requirePlainFile(child);
                applyFileAcl(child, user);
            }
        }
    }

    private static void secureFiles(Dictionary<string, object> request, SecurityIdentifier user)
    {
        var root = fullPath(text(request, "root"));
        var paths = request.ContainsKey("paths") ? request["paths"] as object[] : null;
        if (paths == null || paths.Length == 0 || paths.Length > 32)
            throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        foreach (var raw in paths)
        {
            var path = fullPath((string)raw);
            if (!inside(path, root)) throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
            requirePlainFile(path);
            applyFileAcl(path, user);
            verifyPath(path, user, false);
        }
    }

    [STAThread]
    private static int Main()
    {
        try
        {
            var raw = Console.In.ReadToEnd();
            if (String.IsNullOrWhiteSpace(raw) || raw.Length > 65536)
                throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
            var request = record(serializer.DeserializeObject(raw));
            var action = text(request, "action");
            requirePrimaryIdentity();
            var user = currentUser();
            if (action == "ensure")
            {
                var scope = text(request, "scope");
                if (scope == "default") ensureDefault(request, user);
                else if (scope == "custom") ensureCustom(request, user);
                else throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
                writeResult(new Dictionary<string, object>
                {
                    { "ok", true },
                    { "errorCode", null },
                    { "currentUserSid", user.Value },
                });
                return 0;
            }
            if (action == "verify" || action == "inspect")
            {
                var items = inspectPaths(request, user);
                if (action == "verify")
                {
                    var paths = request["paths"] as object[];
                    foreach (var rawPath in paths)
                    {
                        var path = fullPath((string)rawPath);
                        if (Directory.Exists(path)) verifyPath(path, user, true);
                        else verifyPath(path, user, false);
                    }
                }
                writeResult(new Dictionary<string, object>
                {
                    { "ok", true },
                    { "errorCode", null },
                    { "currentUserSid", user.Value },
                    { "items", items },
                });
                return 0;
            }
            if (action == "secure-tree")
            {
                var root = fullPath(text(request, "root"));
                var path = fullPath(text(request, "path"));
                secureTree(root, path, user);
                writeResult(new Dictionary<string, object>
                {
                    { "ok", true },
                    { "errorCode", null },
                    { "currentUserSid", user.Value },
                });
                return 0;
            }
            if (action == "secure-files")
            {
                secureFiles(request, user);
                writeResult(new Dictionary<string, object>
                {
                    { "ok", true },
                    { "errorCode", null },
                    { "currentUserSid", user.Value },
                });
                return 0;
            }
            throw new AclFailure("CATALOG_SECURITY_PATH_INVALID");
        }
        catch (AclFailure error)
        {
            writeResult(new Dictionary<string, object>
            {
                { "ok", false },
                { "errorCode", error.Code },
            });
            return 0;
        }
        catch (UnauthorizedAccessException)
        {
            writeResult(new Dictionary<string, object>
            {
                { "ok", false },
                { "errorCode", "CATALOG_SECURITY_ACCESS_DENIED" },
            });
            return 0;
        }
        catch (Exception error)
        {
            var code = error is IOException || error is Win32Exception
                ? "CATALOG_SECURITY_UNAVAILABLE"
                : "CATALOG_SECURITY_DACL_INVALID";
            writeResult(new Dictionary<string, object>
            {
                { "ok", false },
                { "errorCode", code },
            });
            return 1;
        }
    }
}
