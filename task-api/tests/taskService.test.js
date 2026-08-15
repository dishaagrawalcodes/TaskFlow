const taskService = require('../src/services/taskService');

describe('taskService', () => {
  beforeEach(() => {
    taskService._reset();
  });

  describe('create', () => {
    it('creates a task with defaults applied', () => {
      const task = taskService.create({ title: 'Write tests' });

      expect(task.id).toBeDefined();
      expect(task.title).toBe('Write tests');
      expect(task.description).toBe('');
      expect(task.status).toBe('todo');
      expect(task.priority).toBe('medium');
      expect(task.dueDate).toBeNull();
      expect(task.completedAt).toBeNull();
      expect(task.createdAt).toBeDefined();
    });

    it('respects fields explicitly passed in', () => {
      const task = taskService.create({
        title: 'Ship feature',
        description: 'details',
        status: 'in_progress',
        priority: 'high',
        dueDate: '2026-01-01T00:00:00.000Z',
      });

      expect(task.status).toBe('in_progress');
      expect(task.priority).toBe('high');
      expect(task.dueDate).toBe('2026-01-01T00:00:00.000Z');
    });

    it('assigns each task a unique id', () => {
      const a = taskService.create({ title: 'A' });
      const b = taskService.create({ title: 'B' });
      expect(a.id).not.toBe(b.id);
    });
  });

  describe('getAll / findById', () => {
    it('returns an empty array when no tasks exist', () => {
      expect(taskService.getAll()).toEqual([]);
    });

    it('returns all created tasks', () => {
      taskService.create({ title: 'A' });
      taskService.create({ title: 'B' });
      expect(taskService.getAll()).toHaveLength(2);
    });

    it('returns a copy, not a live reference to the internal store', () => {
      taskService.create({ title: 'A' });
      const list = taskService.getAll();
      list.push({ id: 'fake', title: 'injected' });
      expect(taskService.getAll()).toHaveLength(1);
    });

    it('finds a task by id', () => {
      const created = taskService.create({ title: 'A' });
      expect(taskService.findById(created.id)).toEqual(created);
    });

    it('returns undefined for a non-existent id', () => {
      expect(taskService.findById('does-not-exist')).toBeUndefined();
    });
  });

  describe('getByStatus', () => {
    beforeEach(() => {
      taskService.create({ title: 'A', status: 'todo' });
      taskService.create({ title: 'B', status: 'in_progress' });
      taskService.create({ title: 'C', status: 'done' });
    });

    it('returns only tasks matching the given status exactly', () => {
      const result = taskService.getByStatus('todo');
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('todo');
    });

    // BUG: getByStatus uses String.includes() for matching, so a status query
    // that is a *substring* of another valid status incorrectly matches it.
    // 'done'.includes('on') === true, so querying status=on should return
    // zero tasks but currently returns the 'done' task too.
    // See BUGS.md, Bug #1.
    it.failing('does not substring-match an unrelated status value', () => {
      const result = taskService.getByStatus('on');
      expect(result).toHaveLength(0);
    });
  });

  describe('getPaginated', () => {
    beforeEach(() => {
      for (let i = 1; i <= 25; i++) {
        taskService.create({ title: `Task ${i}` });
      }
    });

    // BUG (fixed in Part B): getPaginated used to compute offset as
    // `page * limit` instead of `(page - 1) * limit`, so requesting page=1
    // skipped the first `limit` tasks entirely. See BUGS.md, Bug #2.
    it('page 1 returns the first `limit` tasks', () => {
      const result = taskService.getPaginated(1, 10);
      expect(result).toHaveLength(10);
      expect(result[0].title).toBe('Task 1');
      expect(result[9].title).toBe('Task 10');
    });

    it('page 2 returns the next `limit` tasks', () => {
      const result = taskService.getPaginated(2, 10);
      expect(result).toHaveLength(10);
      expect(result[0].title).toBe('Task 11');
    });

    it('returns a partial page when fewer items remain', () => {
      const result = taskService.getPaginated(3, 10);
      expect(result).toHaveLength(5);
      expect(result[0].title).toBe('Task 21');
    });

    it('returns an empty array for a page beyond the data', () => {
      const result = taskService.getPaginated(10, 10);
      expect(result).toEqual([]);
    });

    it('falls back to page 1 for a zero or negative page value', () => {
      const result = taskService.getPaginated(0, 10);
      expect(result[0].title).toBe('Task 1');
    });

    it('falls back to a default limit for a zero or negative limit value', () => {
      const result = taskService.getPaginated(1, 0);
      expect(result).toHaveLength(10);
    });
  });

  describe('update', () => {
    it('updates the given fields and leaves others untouched', () => {
      const created = taskService.create({ title: 'Original', priority: 'low' });
      const updated = taskService.update(created.id, { title: 'Changed' });

      expect(updated.title).toBe('Changed');
      expect(updated.priority).toBe('low');
      expect(updated.id).toBe(created.id);
    });

    it('returns null when the task does not exist', () => {
      expect(taskService.update('nope', { title: 'x' })).toBeNull();
    });

    // BUG: update() blindly spreads `fields` over the existing task with no
    // allow-list, so a caller can overwrite `id` or `createdAt` via the
    // request body and silently corrupt the record. This is fixed in Part B
    // — immutable fields are now stripped before merging. See BUGS.md, Bug #4.
    it('does not allow the task id to be overwritten via the update payload', () => {
      const created = taskService.create({ title: 'Original' });
      const updated = taskService.update(created.id, { id: 'hijacked-id', title: 'Changed' });

      expect(updated.id).toBe(created.id);
      expect(taskService.findById(created.id)).toBeDefined();
      expect(taskService.findById('hijacked-id')).toBeUndefined();
    });

    it('does not allow createdAt to be overwritten via the update payload', () => {
      const created = taskService.create({ title: 'Original' });
      const updated = taskService.update(created.id, { createdAt: '1999-01-01T00:00:00.000Z' });

      expect(updated.createdAt).toBe(created.createdAt);
    });
  });

  describe('remove', () => {
    it('removes an existing task and returns true', () => {
      const created = taskService.create({ title: 'A' });
      expect(taskService.remove(created.id)).toBe(true);
      expect(taskService.findById(created.id)).toBeUndefined();
    });

    it('returns false when the task does not exist', () => {
      expect(taskService.remove('nope')).toBe(false);
    });
  });

  describe('completeTask', () => {
    it('sets status to done and stamps completedAt', () => {
      const created = taskService.create({ title: 'A' });
      const completed = taskService.completeTask(created.id);

      expect(completed.status).toBe('done');
      expect(completed.completedAt).not.toBeNull();
    });

    it('returns null when the task does not exist', () => {
      expect(taskService.completeTask('nope')).toBeNull();
    });

    // BUG: completeTask() unconditionally resets priority to 'medium', even
    // if the task was created with 'high' or 'low' priority. This looks like
    // an unintended side effect rather than a deliberate rule, and is not
    // fixed (documented only). See BUGS.md, Bug #3.
    it.failing('preserves the original priority when completing a task', () => {
      const created = taskService.create({ title: 'A', priority: 'high' });
      const completed = taskService.completeTask(created.id);
      expect(completed.priority).toBe('high');
    });
  });

  describe('getStats', () => {
    it('counts tasks by status', () => {
      taskService.create({ title: 'A', status: 'todo' });
      taskService.create({ title: 'B', status: 'todo' });
      taskService.create({ title: 'C', status: 'in_progress' });
      taskService.create({ title: 'D', status: 'done' });

      const stats = taskService.getStats();
      expect(stats).toEqual({ todo: 2, in_progress: 1, done: 1, overdue: 0 });
    });

    it('counts a task with a past dueDate and non-done status as overdue', () => {
      taskService.create({ title: 'A', dueDate: '2020-01-01T00:00:00.000Z' });
      const stats = taskService.getStats();
      expect(stats.overdue).toBe(1);
    });

    it('does not count a completed task with a past dueDate as overdue', () => {
      taskService.create({ title: 'A', status: 'done', dueDate: '2020-01-01T00:00:00.000Z' });
      const stats = taskService.getStats();
      expect(stats.overdue).toBe(0);
    });

    it('does not count a task with a future dueDate as overdue', () => {
      taskService.create({ title: 'A', dueDate: '2099-01-01T00:00:00.000Z' });
      const stats = taskService.getStats();
      expect(stats.overdue).toBe(0);
    });

    it('does not count a task with no dueDate as overdue', () => {
      taskService.create({ title: 'A' });
      const stats = taskService.getStats();
      expect(stats.overdue).toBe(0);
    });
  });
});
