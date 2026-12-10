import { ref, shallowRef } from "vue";
import type { UserIdentity } from "@toonflow/multi-tenant-user-web/types";
import {
  localDefaultProfileIdentitySource,
  localTestProfileIdentitySource,
  type LocalProfileIdentitySource,
  type LocalTestProfile,
} from "@toonflow/assets/manualTestProfile";

export const currentUser = shallowRef<UserIdentity | null>(null);
export const publicWeb = ref(false);
export const hostWeb = ref(false);

const hostWindow = window as Window & { evideoManualTestProfile?: LocalTestProfile };
export const localManualTestProfile = shallowRef<LocalTestProfile | null>(hostWindow.evideoManualTestProfile ?? null);
export const localProfileIdentitySource: LocalProfileIdentitySource = localManualTestProfile.value
  ? localTestProfileIdentitySource
  : localDefaultProfileIdentitySource;
