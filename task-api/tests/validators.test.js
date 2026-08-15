const { validateCreateTask, validateUpdateTask, validateAssign } = require('../src/utils/validators');

describe('validateCreateTask', () => {
  it('passes for a minimal valid body', () => {
    expect(validateCreateTask({ title: 'Do a thing' })).toBeNull();
  });

  it('rejects a missing title', () => {
    expect(validateCreateTask({})).toMatch(/title/);
  });

  it('rejects an empty/whitespace-only title', () => {
    expect(validateCreateTask({ title: '   ' })).toMatch(/title/);
  });

  it('rejects a non-string title', () => {
    expect(validateCreateTask({ title: 123 })).toMatch(/title/);
  });

  it('rejects an invalid status', () => {
    expect(validateCreateTask({ title: 'A', status: 'archived' })).toMatch(/status/);
  });

  it('rejects an invalid priority', () => {
    expect(validateCreateTask({ title: 'A', priority: 'urgent' })).toMatch(/priority/);
  });

  it('rejects an unparseable dueDate', () => {
    expect(validateCreateTask({ title: 'A', dueDate: 'not-a-date' })).toMatch(/dueDate/);
  });

  it('accepts a valid ISO dueDate', () => {
    expect(validateCreateTask({ title: 'A', dueDate: '2026-01-01T00:00:00.000Z' })).toBeNull();
  });
});

describe('validateUpdateTask', () => {
  it('passes for an empty body (no fields required on update)', () => {
    expect(validateUpdateTask({})).toBeNull();
  });

  it('rejects an empty-string title if provided', () => {
    expect(validateUpdateTask({ title: '' })).toMatch(/title/);
  });

  it('rejects an invalid status if provided', () => {
    expect(validateUpdateTask({ status: 'nope' })).toMatch(/status/);
  });

  it('rejects an invalid priority if provided', () => {
    expect(validateUpdateTask({ priority: 'nope' })).toMatch(/priority/);
  });

  it('rejects an unparseable dueDate if provided', () => {
    expect(validateUpdateTask({ dueDate: 'nope' })).toMatch(/dueDate/);
  });
});

describe('validateAssign', () => {
  it('passes for a valid assignee string', () => {
    expect(validateAssign({ assignee: 'Rohit' })).toBeNull();
  });

  it('rejects a missing assignee', () => {
    expect(validateAssign({})).toMatch(/assignee/);
  });

  it('rejects an empty-string assignee', () => {
    expect(validateAssign({ assignee: '' })).toMatch(/assignee/);
  });

  it('rejects a whitespace-only assignee', () => {
    expect(validateAssign({ assignee: '   ' })).toMatch(/assignee/);
  });

  it('rejects a non-string assignee', () => {
    expect(validateAssign({ assignee: 42 })).toMatch(/assignee/);
  });
});
