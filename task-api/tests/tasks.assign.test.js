const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

describe('PATCH /tasks/:id/assign', () => {
  beforeEach(() => {
    taskService._reset();
  });

  it('assigns a task to the given name and returns the updated task', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: 'Rohit' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Rohit');
    expect(res.body.id).toBe(created.body.id);
  });

  it('trims surrounding whitespace on the assignee name', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: '  Rohit  ' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Rohit');
  });

  it('returns 404 when the task does not exist', async () => {
    const res = await request(app)
      .patch('/tasks/does-not-exist/assign')
      .send({ assignee: 'Rohit' });

    expect(res.status).toBe(404);
  });

  it('returns 400 when assignee is missing', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/assignee/);
  });

  it('returns 400 when assignee is an empty string', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: '' });

    expect(res.status).toBe(400);
  });

  it('returns 400 when assignee is whitespace only', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: '   ' });

    expect(res.status).toBe(400);
  });

  it('returns 400 when assignee is not a string', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: 42 });

    expect(res.status).toBe(400);
  });

  // Design decision: re-assigning an already-assigned task is allowed and
  // simply overwrites the previous assignee, rather than rejecting with a
  // 409 Conflict. This mirrors how PUT/PATCH-style updates behave elsewhere
  // in this API (e.g. PATCH /:id/complete can be called on a task that's
  // already done) and covers the common real-world case of reassigning work.
  // See SUBMISSION_NOTES.md for the alternative considered.
  it('allows reassigning a task that is already assigned', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });
    await request(app).patch(`/tasks/${created.body.id}/assign`).send({ assignee: 'Rohit' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: 'Priya' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Priya');
  });

  it('a newly created task has assignee null until assigned', async () => {
    const created = await request(app).post('/tasks').send({ title: 'A' });
    expect(created.body.assignee).toBeNull();
  });
});
