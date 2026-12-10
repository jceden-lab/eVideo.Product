export const localTestProfileIdentitySource = "LOCAL_TEST_PROFILE" as const;
export const localDefaultProfileIdentitySource = "LOCAL_DEFAULT_PROFILE" as const;

export type LocalTestProfileAvatar =
  | Readonly<{ kind: "initial"; value: string }>
  | Readonly<{ kind: "image"; value: string }>;

export type LocalTestProfile = Readonly<{
  source: typeof localTestProfileIdentitySource;
  displayName: string;
  email: string;
  avatar: LocalTestProfileAvatar;
  organizationName?: string;
  jobTitle?: string;
  showIdentityMode: boolean;
}>;

export type LocalProfileIdentitySource =
  | typeof localTestProfileIdentitySource
  | typeof localDefaultProfileIdentitySource;
