/**
 * "Delete my game data" on /settings (docs/auth.md#settings): every daily game, blitz run and
 * leaderboard best of one player, in one batch. The account itself stays: username, picture,
 * sign-in methods and friends are untouched.
 */
export async function deleteGameData(db: D1Database, userId: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM blitz_best WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM blitz WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM daily WHERE user_id = ?').bind(userId),
  ]);
}
