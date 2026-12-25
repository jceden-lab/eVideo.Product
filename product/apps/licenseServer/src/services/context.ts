import type { LicenseServiceConfig } from "@/config";
import type { LicenseDatabase } from "@/db/client";

export interface LicenseServiceContext {
  config: LicenseServiceConfig;
  database: LicenseDatabase;
}
