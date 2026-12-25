import { spawn } from 'child_process';

function run(name, cmd, args, cwd) {
  const proc = spawn(cmd, args, { cwd, stdio: 'inherit', shell: true });
  proc.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return proc;
}

console.log('🚀 Starting SmartNotes AI (Backend + Frontend)...');
const server = run('server', 'npm', ['run', 'dev'], './server');
const client = run('client', 'npm', ['run', 'dev'], './client');

function shutdown() {
  server.kill('SIGINT');
  client.kill('SIGINT');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
