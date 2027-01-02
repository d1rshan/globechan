import { avatarPath, builtInAvatar, isAvatarId } from '../src/lib/avatars';
import { HttpError } from './http';

export function builtInChoice(value: unknown): string {
  if (!isAvatarId(value)) throw new HttpError(400, 'Choose an available avatar');
  return avatarPath(value);
}

/** Provider account candidates are always external HTTPS images. */
export function safeAvatar(url: string | null | undefined): string | null {
  return url && /^https:\/\/[^\s"'<>]+$/.test(url) ? url : null;
}

/** Published pictures can also be one of our own assets. */
export function publicAvatar(url: string | null | undefined): string | null {
  const id = builtInAvatar(url);
  return id ? avatarPath(id) : safeAvatar(url);
}
