export const studentTargetSql = `(
  a.target_type = 'all'
  OR EXISTS (
    SELECT 1 FROM assignment_groups ag
    JOIN group_members gm ON gm.group_id = ag.group_id
    WHERE ag.assignment_id = a.id AND gm.user_id = u.id
  )
)`;

export async function assignmentTargetIds(db, assignmentId) {
  const result = await db.query(
    `SELECT DISTINCT u.id FROM assignments a JOIN users u ON u.role = 'student'
     WHERE a.id = $1 AND ${studentTargetSql}`,
    [assignmentId]
  );
  return result.rows.map((row) => row.id);
}

export function badgeList({ confirmedCount, onTimeCount, groups, pendingCount }) {
  const badges = [];
  if (confirmedCount > 0) badges.push({ id: 'first-submission', name: 'First Submission', description: 'Confirmed your first submission.' });
  if (groups.some((group) => group.confirmed_count > 0)) badges.push({ id: 'group-contributor', name: 'Group Contributor', description: 'Contributed to a group assignment.' });
  if (pendingCount === 0 && confirmedCount > 0) badges.push({ id: 'all-caught-up', name: 'All Caught Up', description: 'No outstanding assignments.' });
  if (onTimeCount >= 3) badges.push({ id: 'on-time-streak', name: 'On-Time Streak', description: 'At least three submissions confirmed before deadlines.' });
  return badges;
}
