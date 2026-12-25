import { resolve } from "node:path";
import { aclProblem, currentUserSid, inspectLicenseDataAcl } from "./licenseDataAclInspection.ts";

const args = process.argv.slice(2);
const index = args.indexOf("--dir");
const directory = index >= 0 ? args[index + 1] : process.env.EV_LICENSE_DATA_DIR;
if (!directory) {
  console.error("用法：bun verification/checkLicenseDataAcl.ts --dir <隔离授权数据目录>");
  process.exit(2);
}
const allowedSids = [currentUserSid(), "S-1-5-18", "S-1-5-32-544"];
const entries = inspectLicenseDataAcl(resolve(directory));
const problem = aclProblem(entries, allowedSids);
console.log(JSON.stringify({
  directory: resolve(directory),
  allowedSids,
  ok: problem === null,
  problem,
  entries,
}, null, 2));
process.exit(problem === null ? 0 : 1);
