import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const cwd = fileURLToPath(new URL('../', import.meta.url));
const compose = (...args) => exec('docker', ['compose', ...args], { cwd, windowsHide: true, timeout: 30000 });

export async function manualAction(origin, params) {
  let worker = params.get('worker');
  const action = params.get('action');
  const id = params.get('object');
  if (!['127.0.0.1', 'localhost'].includes(origin.hostname) || origin.protocol !== 'http:') {
    throw new Error('Worker controls require the local Compose controller.');
  }
  if ((action !== 'corrupt' && !/^worker[1-4]$/.test(worker)) || !['start', 'stop', 'flip', 'corrupt'].includes(action) || !/^[a-f0-9-]{36}$/.test(id || '')) {
    throw new Error('Select a demo object, worker and action.');
  }
  const { stdout } = await compose('port', 'controller', '8000');
  if (!stdout.trim().endsWith(':' + (origin.port || '80'))) throw new Error('The local Compose port differs from the console controller.');
  async function inspect(suffix) {
    const response = await fetch(new URL(suffix, origin), { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Could not inspect the selected object (HTTP ' + response.status + ').');
    return response.json();
  }
  if (action !== 'corrupt') {
    const metadata = await inspect('/api/v1/objects/' + id + '/metadata');
    if (metadata.custom?.manual_drill !== true) throw new Error('Use a sample marked for manual testing.');
  }
  if (action === 'start' || action === 'stop') {
    await compose(action, worker);
    return { message: worker + (action === 'stop' ? ' stopped.' : ' started.') };
  }
  const report = await inspect('/api/v1/admin/chunks/' + id);
  const live = replica => replica.worker_status === 'alive' && replica.state === 'ok' && /^worker[1-4]$/.test(replica.worker_id);
  let chunk;
  if (action === 'corrupt') {
    chunk = report.chunks.find(c => c.replicas.filter(live).length >= 2) || report.chunks.find(c => c.replicas.some(live));
    if (!chunk) throw new Error('This file has no chunk with a live replica available to corrupt.');
    worker = chunk.replicas.find(live).worker_id;
  } else {
    chunk = report.chunks.find(c => c.chunk_id === params.get('chunk'));
  }
  if (!chunk?.replicas.some(r => r.worker_id === worker && live(r))) {
    throw new Error('Refresh placement and choose a live holder of this chunk.');
  }
  const helper = await readFile(new URL('../scripts/corrupt_chunk.py', import.meta.url), 'utf8');
  const result = await compose('exec', '-T', worker, 'python', '-c', helper, chunk.chunk_id, 'flip');
  return { message: worker + ': ' + result.stdout.trim(), worker, chunkId: chunk.chunk_id, chunkIndex: chunk.index };
}
