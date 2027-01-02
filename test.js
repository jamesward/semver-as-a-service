const app = require('./app');
const request = require('supertest');
const assert = require('node:assert');
const express = require('express');

describe('app', function() {
  this.timeout(60000);

  it('/validRange/1', function(done) {
    request(app)
      .get('/validRange?range=1')
      .expect(200)
      .expect(">=1.0.0 <2.0.0-0")
      .end(done);
  });
  it('/validRange?range=asdf', function(done) {
    request(app)
        .get('/validRange?range=asdf')
        .expect(400)
        .end(done);
  });
  it('/maxSatisfying?v=1.0.1&v=1.0.2&range=>=1.0.0%20<2', function(done) {
    request(app)
        .get('/maxSatisfying?v=1.0.1&v=1.0.2&range=>=1.0.0 <2')
        .expect(200)
        .expect("1.0.2")
        .end(done);
  });
  it('/maxSatisfying?v=1.0.0&range=>=1.0.0 <2.0.0-0', function(done) {
    request(app)
        .get('/maxSatisfying?v=1.0.0&range=>=1.0.0 <2.0.0-0')
        .expect(200)
        .expect("1.0.0")
        .end(done);
  });

  // What `get` prints while it answers.
  async function printed(app, path) {
    const lines = [];
    const log = console.log;
    console.log = line => lines.push(line);
    try {
      const res = await request(app).get(path).set('X-Request-ID', 'req-1');
      return {status: res.status, lines};
    } finally {
      console.log = log;
    }
  }

  it('logs a defect as one ERROR line that says why, and for which request', async function() {
    const broken = express();
    broken.get('/broken', () => { throw new TypeError('a defect') });
    broken.use(app.failed);
    const {status, lines} = await printed(broken, '/broken');
    assert.equal(status, 500);
    assert.equal(lines.length, 1);
    const line = JSON.parse(lines[0]);
    assert.equal(line.level, 'ERROR');
    assert.equal(line.error, 'TypeError: a defect');
    assert.match(line.cause, /test\.js/);
    assert.equal(line.request_id, 'req-1');
  });
  it("doesn't log what the client did wrong", async function() {
    assert.deepEqual(await printed(app, '/validRange?range=asdf'), {status: 400, lines: []});
  });
});
