/**
 * U4 Local Server 独立授权保护的对外入口（供 Desktop 主进程与验证使用）。
 */
export {
  configureServerLicense,
  confirmServerProtectedOperation,
  installServerLicenseAuthority,
  isLicenseRestrictedError,
  LicenseRestrictedError,
  licenseGuardMiddleware,
  licenseRestrictedErrorCode,
  licenseRestrictedResponseBody,
  markLicenseConfirmedForRequest,
  requireServerProtectedOperation,
  resetServerLicenseEnforcement,
  serverLicenseStatus,
  type ServerLicenseAuthority,
  type ServerLicenseDecision,
  type ServerLicenseEnforcementMode,
  type ServerLicenseStatus,
} from "./enforcement";
export {
  normalizeServerLicensePath,
  serverLicenseOperationClass,
  serverLicenseReadOnlyRoutes,
  type ServerLicenseOperationClass,
} from "./policy";
