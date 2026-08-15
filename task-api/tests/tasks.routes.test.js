const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

describe('Tasks API', () => {
  beforeEach(() => {
    taskService._reset();
  });

  describe('POST /tasks', () => {
    it('creates a task and returns 201', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'Write tests', priority: 'high' });

      expect(res.status).toBe(201);
      expect(res.body.title).toBe('Write tests');
      expect(res.body.priority).toBe('high');
      expect(res.body.status).toBe('todo');
      expect(res.body.id).toBeDefined();
    });

    it('returns 400 when title is missing', async () => {
      const res = await request(app).post('/tasks').send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/title/);
    });

    it('returns 400 for an invalid status', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'A', status: 'archived' });
      expect(res.status).toBe(400);
    });

    it('returns 400 for an invalid dueDate', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'A', dueDate: 'not-a-date' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /tasks', () => {
    it('returns an empty list initially', async () => {
      const res = await request(app).get('/tasks');
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('returns all created tasks', async () => {
      await request(app).post('/tasks').send({ title: 'A' });
      await request(app).post('/tasks').send({ title: 'B' });

      const res = await request(app).get('/tasks');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });

    it('filters by status', async () => {
      await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
      await request(app).post('/tasks').send({ title: 'B', status: 'done' });

      const res = await request(app).get('/tasks?status=done');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].title).toBe('B');
    });

    it('returns an empty list for a status with no matches', async () => {
      await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
      const res = await request(app).get('/tasks?status=done');
      expect(res.body).toEqual([]);
    });

    it('paginates results', async () => {
      for (let i = 1; i <= 15; i++) {
        await request(app).post('/tasks').send({ title: `Task ${i}` });
      }

      const res = await request(app).get('/tasks?page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(10);
      expect(res.body[0].title).toBe('Task 1');
    });

    it('defaults page/limit when only one is given', async () => {
      for (let i = 1; i <= 3; i++) {
        await request(app).post('/tasks').send({ title: `Task ${i}` });
      }

      const res = await request(app).get('/tasks?page=1');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(3);
    });
  });

  describe('GET /tasks/stats', () => {
    it('returns zeroed counts when there are no tasks', async () => {
      const res = await request(app).get('/tasks/stats');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
    });

    it('returns correct counts and overdue total', async () => {
      await request(app).post('/tasks').send({ title: 'A', status: 'todo', dueDate: '2020-01-01T00:00:00.000Z' });
      await request(app).post('/tasks').send({ title: 'B', status: 'done' });

      const res = await request(app).get('/tasks/stats');
      expect(res.body).toEqual({ todo: 1, in_progress: 0, done: 1, overdue: 1 });
    });
  });

  describe('PUT /tasks/:id', () => {
    it('updates an existing task', async () => {
      const created = await request(app).post('/tasks').send({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${created.body.id}`)
        .send({ title: 'Changed' });

      expect(res.status).toBe(200);
      expect(res.body.title).toBe('Changed');
    });

    it('returns 404 for a non-existent task', async () => {
      const res = await request(app).put('/tasks/does-not-exist').send({ title: 'x' });
      expect(res.status).toBe(404);
    });

    it('returns 400 for an invalid update payload', async () => {
      const created = await request(app).post('/tasks').send({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${created.body.id}`)
        .send({ status: 'archived' });

      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /tasks/:id', () => {
    it('deletes an existing task and returns 204', async () => {
      const created = await request(app).post('/tasks').send({ title: 'A' });
      const res = await request(app).delete(`/tasks/${created.body.id}`);
      expect(res.status).toBe(204);

      const list = await request(app).get('/tasks');
      expect(list.body).toHaveLength(0);
    });

    it('returns 404 when deleting a non-existent task', async () => {
      const res = await request(app).delete('/tasks/does-not-exist');
      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /tasks/:id/complete', () => {
    it('marks a task as done and stamps completedAt', async () => {
      const created = await request(app).post('/tasks').send({ title: 'A' });
      const res = await request(app).patch(`/tasks/${created.body.id}/complete`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('done');
      expect(res.body.completedAt).not.toBeNull();
    });

    it('returns 404 for a non-existent task', async () => {
      const res = await request(app).patch('/tasks/does-not-exist/complete');
      expect(res.status).toBe(404);
    });
  });
});
