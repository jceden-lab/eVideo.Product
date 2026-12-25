import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";

/**
 * EVIDEO-V2-U5-L3A：仅用于自动化验证的一次性测试证书与端口工具。
 * 只在调用方传入的系统临时目录内生成一次性自建测试 CA 与服务器证书（SAN 仅含 127.0.0.1），
 * 不写入仓库、不安装进任何信任存储、不用于任何部署；测试结束后随临时目录一起删除。
 */

export interface TestCertificateKit {
  directory: string;
  opensslPath: string;
  caCertPath: string;
  caKeyPath: string;
  caPem: string;
  otherCaPem: string;
  serverCertPath: string;
  serverKeyPath: string;
  serverKeyPem: string;
}

export async function generateTestCertificates(directory: string): Promise<TestCertificateKit> {
  const opensslPath = Bun.which("openssl") ?? "C:\\Program Files\\OpenSSL-Win64\\bin\\openssl.exe";
  await mkdir(directory, { recursive: true });

  function openssl(args: string[]): void {
    const result = Bun.spawnSync([opensslPath, ...args], {
      cwd: directory,
      windowsHide: true,
      stdout: "pipe",
      stderr: "pipe",
    });
    if (result.exitCode !== 0) {
      throw new Error(`一次性测试证书生成失败：${new TextDecoder().decode(result.stderr).slice(0, 400)}`);
    }
  }

  openssl([
    "req", "-x509", "-newkey", "rsa:2048", "-nodes",
    "-keyout", "ca.key", "-out", "ca.pem", "-days", "2",
    "-subj", "/CN=eVideo U5-L3A Test CA",
    "-addext", "basicConstraints=critical,CA:TRUE",
    "-addext", "keyUsage=critical,keyCertSign,cRLSign",
  ]);
  openssl([
    "req", "-x509", "-newkey", "rsa:2048", "-nodes",
    "-keyout", "other-ca.key", "-out", "other-ca.pem", "-days", "2",
    "-subj", "/CN=eVideo U5-L3A Other Test CA",
    "-addext", "basicConstraints=critical,CA:TRUE",
    "-addext", "keyUsage=critical,keyCertSign,cRLSign",
  ]);
  await writeFile(
    join(directory, "server-ext.cnf"),
    "subjectAltName=IP:127.0.0.1\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n",
    "utf8",
  );
  openssl([
    "req", "-newkey", "rsa:2048", "-nodes",
    "-keyout", "server.key", "-out", "server.csr",
    "-subj", "/CN=eVideo U5-L3A Test Server",
  ]);
  openssl([
    "x509", "-req", "-in", "server.csr",
    "-CA", "ca.pem", "-CAkey", "ca.key", "-CAcreateserial",
    "-out", "server.pem", "-days", "2", "-extfile", "server-ext.cnf",
  ]);

  return {
    directory,
    opensslPath,
    caCertPath: join(directory, "ca.pem"),
    caKeyPath: join(directory, "ca.key"),
    caPem: await Bun.file(join(directory, "ca.pem")).text(),
    otherCaPem: await Bun.file(join(directory, "other-ca.pem")).text(),
    serverCertPath: join(directory, "server.pem"),
    serverKeyPath: join(directory, "server.key"),
    serverKeyPem: await Bun.file(join(directory, "server.key")).text(),
  };
}

export async function allocateLoopbackPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolvePromise());
  });
  const port = (server.address() as { port: number }).port;
  await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
  return port;
}
