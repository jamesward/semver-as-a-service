const semver = require('semver')
const express = require('express')

const app = express()

app.set('port', (process.env.PORT || 5000))

app.get('/validRange', (req, res) => {
  const validRange = semver.validRange(req.query["range"])
  if (validRange != null) {
    res.send(validRange)
  }
  else {
    res.status(400).send()
  }
});

function stringOrArrayToArray(thing) {
  if (typeof thing == "string") {
    return [thing]
  } else if (thing instanceof Array) {
    return thing
  }
  else {
    return null
  }
}

app.get('/maxSatisfying', (req, res) => {
  const versions = stringOrArrayToArray(req.query["v"])
  if (versions != null) {
    const maxSatisfying = semver.maxSatisfying(versions, req.query["range"])
    if (maxSatisfying != null) {
      res.send(maxSatisfying)
    } else {
      res.status(400).send()
    }
  }
  else {
    res.status(400).send()
  }
});

// One JSON line, as heroku-ops reads it: it counts ERROR, and alerts on the first FATAL (broken until a person fixes it).
function logFailure(level, message, err, fields) {
  console.log(JSON.stringify({timestamp: new Date().toISOString(), level, message, error: String(err), cause: err?.stack, ...fields}))
}

// Four parameters make it Express's error handler. What the client did wrong (a 4xx) is left to Express, and isn't logged as an error.
function failed(err, req, res, next) {
  const status = err?.status ?? err?.statusCode ?? 500
  if (status < 500) return next(err)
  logFailure('ERROR', `${req.method} ${req.path} failed`, err, {request_id: req.get('x-request-id')})
  if (res.headersSent) return res.destroy()
  res.status(status).send()
}

app.use(failed)

// Node would print a stack trace, which has no level, and exit: this says the same in one line.
for (const event of ['uncaughtException', 'unhandledRejection']) {
  process.on(event, err => {
    logFailure('FATAL', `Stopped by an ${event}`, err)
    process.exit(1)
  })
}

app.listen(app.get('port'), err => {
  if (err) {
    logFailure('FATAL', "Can't listen on port " + app.get('port'), err)
    process.exit(1)
  }
  console.log('Node app is running at localhost:' + app.get('port'))
})

module.exports = app
module.exports.failed = failed
