import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';

/** Returns a supertest agent signed in as the given seeded user. */
async function loginAs(app, email) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email }).expect(200);
  return agent;
}

let app;
beforeEach(() => {
  app = createApp({ db: openDb(':memory:'), sessionSecret: 'test-secret' });
});

describe('auth', () => {
  it('rejects unauthenticated requests', async () => {
    await request(app).get('/api/documents').expect(401);
  });

  it('rejects unknown emails', async () => {
    await request(app).post('/api/auth/login').send({ email: 'nobody@x.test' }).expect(401);
  });

  it('rejects a forged (unsigned) session cookie', async () => {
    await request(app).get('/api/auth/me').set('Cookie', 'uid=u_alice').expect(401);
  });
});

describe('documents', () => {
  it('creates, renames, edits and reopens a document with formatting preserved', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const { body: created } = await alice.post('/api/documents').send({ title: 'Plan' }).expect(201);

    const html = '<h2>Goals</h2><p><strong>Ship</strong> <em>it</em> <u>today</u></p><ul><li><p>one</p></li></ul>';
    await alice.patch(`/api/documents/${created.id}`).send({ title: 'Q1 Plan', content: html }).expect(200);

    const { body: reopened } = await alice.get(`/api/documents/${created.id}`).expect(200);
    expect(reopened.title).toBe('Q1 Plan');
    expect(reopened.content).toBe(html);
    expect(reopened.role).toBe('owner');
  });

  it('strips unsafe HTML on save', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const { body: doc } = await alice.post('/api/documents').send({}).expect(201);
    const { body } = await alice
      .patch(`/api/documents/${doc.id}`)
      .send({ content: '<p onclick="x()">hi<script>alert(1)</script></p>' })
      .expect(200);
    expect(body.content).toBe('<p>hi</p>');
  });

  it('validates titles', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    await alice.post('/api/documents').send({ title: '   ' }).expect(400);
    await alice.post('/api/documents').send({ title: 'x'.repeat(201) }).expect(400);
  });
});

describe('sharing and access control', () => {
  it('lets an owner share, and separates owned from shared documents', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const carol = await loginAs(app, 'carol@ajaia.test');
    const { body: doc } = await alice.post('/api/documents').send({ title: 'Secret' }).expect(201);

    // Carol cannot see it before it is shared (404, so ids are not leaked).
    await carol.get(`/api/documents/${doc.id}`).expect(404);

    await alice.post(`/api/documents/${doc.id}/shares`).send({ email: 'carol@ajaia.test', role: 'viewer' }).expect(201);

    const { body: lists } = await carol.get('/api/documents').expect(200);
    expect(lists.owned.map((d) => d.id)).not.toContain(doc.id);
    expect(lists.shared.find((d) => d.id === doc.id)).toMatchObject({ role: 'viewer', owner_name: 'Alice Johnson' });
  });

  it('enforces viewer vs editor permissions', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const bob = await loginAs(app, 'bob@ajaia.test');
    const { body: doc } = await alice.post('/api/documents').send({ title: 'Doc' }).expect(201);

    await alice.post(`/api/documents/${doc.id}/shares`).send({ email: 'bob@ajaia.test', role: 'viewer' }).expect(201);
    await bob.patch(`/api/documents/${doc.id}`).send({ content: '<p>hacked</p>' }).expect(403);

    await alice.post(`/api/documents/${doc.id}/shares`).send({ email: 'bob@ajaia.test', role: 'editor' }).expect(201);
    await bob.patch(`/api/documents/${doc.id}`).send({ content: '<p>edited by bob</p>' }).expect(200);

    // Editors still cannot re-share or delete.
    await bob.post(`/api/documents/${doc.id}/shares`).send({ email: 'carol@ajaia.test' }).expect(403);
    await bob.delete(`/api/documents/${doc.id}`).expect(403);
  });

  it('revoking access removes it', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const bob = await loginAs(app, 'bob@ajaia.test');
    const { body: doc } = await alice.post('/api/documents').send({}).expect(201);
    await alice.post(`/api/documents/${doc.id}/shares`).send({ email: 'bob@ajaia.test' }).expect(201);
    await bob.get(`/api/documents/${doc.id}`).expect(200);
    await alice.delete(`/api/documents/${doc.id}/shares/u_bob`).expect(200);
    await bob.get(`/api/documents/${doc.id}`).expect(404);
  });

  it('rejects bad share requests', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const { body: doc } = await alice.post('/api/documents').send({}).expect(201);
    await alice.post(`/api/documents/${doc.id}/shares`).send({ email: 'ghost@ajaia.test' }).expect(404);
    await alice.post(`/api/documents/${doc.id}/shares`).send({ email: 'alice@ajaia.test' }).expect(400);
    await alice.post(`/api/documents/${doc.id}/shares`).send({ email: 'bob@ajaia.test', role: 'admin' }).expect(400);
  });
});

describe('file import', () => {
  it('turns a markdown file into a formatted document', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const md = '# Meeting notes\n\nWe agreed on **three** things:\n\n- scope\n- owners\n- dates\n';
    const { body } = await alice
      .post('/api/documents/import')
      .attach('file', Buffer.from(md), 'notes.md')
      .expect(201);
    expect(body.title).toBe('notes');
    expect(body.content).toContain('<h1>Meeting notes</h1>');
    expect(body.content).toContain('<strong>three</strong>');
    expect(body.content).toContain('<li>scope</li>');
  });

  it('turns a text file into paragraphs and escapes HTML', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const { body } = await alice
      .post('/api/documents/import')
      .attach('file', Buffer.from('Line <one>\n\nSecond para'), 'todo.txt')
      .expect(201);
    expect(body.content).toBe('<p>Line &lt;one&gt;</p><p>Second para</p>');
  });

  it('rejects unsupported file types with a clear message', async () => {
    const alice = await loginAs(app, 'alice@ajaia.test');
    const { body } = await alice
      .post('/api/documents/import')
      .attach('file', Buffer.from('%PDF-1.4'), 'report.pdf')
      .expect(415);
    expect(body.error).toMatch(/Unsupported file type/);
  });
});

describe('docx import', () => {
  it('keeps headings and bold text from a Word document', async () => {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');
    const word = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: 'Quarterly review', heading: HeadingLevel.HEADING_1 }),
            new Paragraph({ children: [new TextRun('Revenue is '), new TextRun({ text: 'up', bold: true })] }),
          ],
        },
      ],
    });
    const buffer = await Packer.toBuffer(word);
    const alice = await loginAs(app, 'alice@ajaia.test');
    const { body } = await alice.post('/api/documents/import').attach('file', buffer, 'Review.docx').expect(201);
    expect(body.title).toBe('Review');
    expect(body.content).toContain('<h1>Quarterly review</h1>');
    expect(body.content).toContain('<strong>up</strong>');
  });
});
