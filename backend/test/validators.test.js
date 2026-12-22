import test from 'node:test';
import assert from 'node:assert/strict';
import { assignmentSchema, confirmationSchema } from '../src/validators/schemas.js';

const assignment = {
  title: 'Research brief',
  description: 'Prepare a short brief.',
  due_date: '2027-01-15T10:00:00.000Z',
  onedrive_link: 'https://onedrive.live.com/?id=assignment',
  target_type: 'all',
  group_ids: []
};

test('assignment validation requires a secure OneDrive URL and groups for group targeting', () => {
  assert.equal(assignmentSchema.parse(assignment).target_type, 'all');
  assert.throws(() => assignmentSchema.parse({ ...assignment, onedrive_link: 'http://onedrive.live.com/' }));
  assert.throws(() => assignmentSchema.parse({ ...assignment, target_type: 'specific_groups' }));
});

test('submission confirmation requires both verification steps', () => {
  assert.deepEqual(confirmationSchema.parse({
    confirmed_step_one: true,
    confirmed_step_two: true,
    notes: 'Uploaded.'
  }), {
    confirmed_step_one: true,
    confirmed_step_two: true,
    notes: 'Uploaded.'
  });
  assert.throws(() => confirmationSchema.parse({ confirmed_step_one: true, confirmed_step_two: false }));
});
