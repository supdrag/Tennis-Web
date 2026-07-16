import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let shuttingDown = false;
const children = [];

function startProcess(label, args) {
  const command = `npm ${args.join(' ')}`;
  const shellCommand = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'sh';
  const shellArgs =
    process.platform === 'win32'
      ? ['/d', '/s', '/c', command]
      : ['-lc', command];

  console.log(`[dev:all] starting ${label}: ${command}`);
  const child = spawn(shellCommand, shellArgs, {
    cwd: rootDir,
    env: process.env,
    stdio: 'inherit'
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) {
      return;
    }
    const reason = signal ? `signal ${signal}` : `code ${code ?? 0}`;
    console.error(`[dev:all] ${label} exited with ${reason}, shutting down the remaining process.`);
    shutdown(typeof code === 'number' ? code : 1);
  });

  child.on('error', (error) => {
    if (shuttingDown) {
      return;
    }
    console.error(`[dev:all] failed to start ${label}`, error);
    shutdown(1);
  });

  children.push(child);
  return child;
}

function terminateChild(child) {
  if (!child || child.killed) {
    return;
  }

  child.kill('SIGINT');
  setTimeout(() => {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }, 1500).unref();
}

function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  for (const child of children) {
    terminateChild(child);
  }
  setTimeout(() => {
    process.exit(exitCode);
  }, 1800).unref();
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`[dev:all] received ${signal}, stopping child processes...`);
    shutdown(0);
  });
}

startProcess('web', ['run', 'dev:web']);
startProcess('api', ['run', 'dev:api']);
