import { computed, shallowRef } from "vue";
import type { LocalTestProfile } from "@toonflow/assets/manualTestProfile";
import type { UserProfileState } from "@toonflow/assets/userProfile";

export type WorkbenchUserState =
  | Readonly<{
      status: "ready";
      source: "LOCAL_PROFILE" | "LOCAL_TEST_PROFILE";
      displayName: string;
      email: string;
      organization: string;
      jobTitle: string;
      avatar: Readonly<{ kind: "initial" | "image"; value: string }>;
      simulated: boolean;
    }>
  | Readonly<{
      status: "error";
      code: string;
      message: string;
    }>;

const hostWindow = window as Window & {
  evideoUserProfileState?: UserProfileState;
  evideoManualTestProfile?: LocalTestProfile;
};
const testProfile = __EVIDEO_ENABLE_MANUAL_TEST_PROFILE__ ? hostWindow.evideoManualTestProfile ?? null : null;

export const userProfileState = shallowRef<UserProfileState>(hostWindow.evideoUserProfileState ?? {
  status: "error",
  code: "PROFILE_READ_FAILED",
  message: "用户资料不可用。",
});
export const manualTestProfile = shallowRef<LocalTestProfile | null>(testProfile);

export const workbenchUserState = computed<WorkbenchUserState>(() => {
  const test = manualTestProfile.value;
  if (test) {
    return {
      status: "ready",
      source: "LOCAL_TEST_PROFILE",
      displayName: test.displayName,
      email: test.email,
      organization: test.organizationName ?? "",
      jobTitle: test.jobTitle ?? "",
      avatar: test.avatar,
      simulated: test.showIdentityMode,
    };
  }
  const state = userProfileState.value;
  if (state.status === "error") {
    return { status: "error", code: state.code, message: state.message };
  }
  return {
    status: "ready",
    source: "LOCAL_PROFILE",
    displayName: state.profile.name,
    email: state.profile.email,
    organization: state.profile.organization,
    jobTitle: state.profile.jobTitle,
    avatar: { kind: "initial", value: Array.from(state.profile.name)[0] ?? "用" },
    simulated: false,
  };
});
