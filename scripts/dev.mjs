import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host })
    const finish = (result) => {
      try {
        socket.destroy()
      } catch {}
      resolve(result)
    }
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
    socket.setTimeout(750, () => finish(false))
  })
}

function prefixStream(stream, tag, target) {
  let buffer = ''
  stream.setEncoding('utf8')
  stream.on('data', (chunk) => {
    buffer += chunk
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.length > 0) target.write(`[${tag}] ${line}\n`)
    }
  })
  stream.on('end', () => {
    if (buffer.length > 0) target.write(`[${tag}] ${buffer}\n`)
  })
}

const apiPort = Number(process.env.PORT || 5000)
const children = []
let shuttingDown = false

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill('SIGTERM')
      } catch {}
    }
  }
  setTimeout(() => process.exit(code), 300).unref()
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

const apiAlreadyRunning = await isPortListening(apiPort)
if (apiAlreadyRunning) {
  process.stdout.write(`[api] Existing backend detected on http://localhost:${apiPort}; reusing it.\n`)
} else {
  const apiProc = spawn(process.execPath, [path.resolve('backend/src/server.js')], {
    cwd: process.cwd(),
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  prefixStream(apiProc.stdout, 'api', process.stdout)
  prefixStream(apiProc.stderr, 'api', process.stderr)
  apiProc.on('exit', (code) => {
    if (!shuttingDown && code && code !== 0) {
      process.stderr.write(`[api] Backend exited with code ${code}\n`)
    }
  })
  children.push(apiProc)
}

const viteBin = path.resolve('node_modules/vite/bin/vite.js')
const webProc = spawn(process.execPath, [viteBin], {
  cwd: process.cwd(),
  env: process.env,
  stdio: ['inherit', 'pipe', 'pipe'],
})
prefixStream(webProc.stdout, 'web', process.stdout)
prefixStream(webProc.stderr, 'web', process.stderr)
webProc.on('exit', (code) => {
  shutdown(code ?? 0)
})
children.push(webProc)
