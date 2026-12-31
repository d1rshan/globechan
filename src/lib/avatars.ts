export const avatars = {
  globe: 'Classic',
  cap: 'Cap',
  shades: 'Shades',
  curious: 'Curious',
  headphones: 'Sleepy',
  beanie: 'Beanie',
  bashful: 'Bashful',
} as const;

export type AvatarId = keyof typeof avatars;
export const avatarIds = Object.keys(avatars) as AvatarId[];

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && Object.hasOwn(avatars, value);
}

export const avatarPath = (id: AvatarId) => `/avatars/${id}.webp`;

export function builtInAvatar(path: string | null | undefined): AvatarId | undefined {
  const id = path?.match(/^\/avatars\/([a-z-]+)\.webp$/)?.[1];
  return isAvatarId(id) ? id : undefined;
}

export function defaultAvatar(username: string | null): AvatarId {
  if (!username) return 'globe';
  let hash = 0;
  for (const char of username.toLowerCase()) hash = Math.imul(hash, 31) + char.charCodeAt(0) | 0;
  return avatarIds[(hash >>> 0) % avatarIds.length];
}
