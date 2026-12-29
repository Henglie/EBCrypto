"""On-demand supervisor for locally installed Python tokenizer libraries.

The application ships this adapter, never tokenizer libraries or vocabularies.
Request data travels over private pipes; process arguments contain no input text.
"""
import json
import os
from pathlib import Path
import queue
import re
import subprocess
import sys
import threading
import time

MAX_REQUEST = 1024 * 1024 + 16384
MAX_RESPONSE = 4 * 1024 * 1024
RUNTIME_DIR = Path(__file__).resolve().parent
ROOT = RUNTIME_DIR.parent


class TokenizerService:
    def __init__(self, owner):
        self.owner = owner
        self.lock = threading.RLock()
        self.exchange_lock = threading.Lock()
        self.process = None
        self.python_id = None
        self.jobs = {}
        self.cancelled = {}
        self.active = None
        self.closed = False
        self.inventory_cache = None
        self.detect_lock = threading.Lock()
        parent = sys.modules[owner.__class__.__module__]
        self.error_class = parent.LocalToolsError
        self.clean_env = parent._clean_env
        self.stop_process = parent._stop_process

    def _error(self, message, status=400):
        return self.error_class(message, status)

    def _runtime_metadata(self, interpreter, cancel=None):
        result = self.owner.runner([interpreter['path'], '-I', '-S', '-B', str(RUNTIME_DIR / 'tokenizer_runtime.py'), '--detect'],
                                   timeout=10, budget=MAX_RESPONSE, cancel=cancel)
        if not result.get('ok'):
            raise self._error('Tokenizer environment inspection failed', 503)
        try:
            value = json.loads(result['output'])
            if value.get('ok') is not True or not isinstance(value.get('libraries'), list) or not isinstance(value.get('models'), list):
                raise ValueError()
            return value
        except (ValueError, TypeError, AttributeError):
            raise self._error('Invalid tokenizer environment response', 502)

    def _interpreters(self, requested='', source=None, cancel=None):
        if not isinstance(requested, str):
            raise self._error('Invalid Python selection')
        with self.owner.detect_lock:
            self.owner._discover()
            choices = list(self.owner.interpreters.values())
        if requested:
            choices = [row for row in choices if row['id'] == requested]
            if not choices:
                raise self._error('Unknown Python interpreter')
        if not choices:
            raise self._error('No local Python interpreter found', 503)
        required = {'huggingface': 'transformers', 'tokenizer-json': 'tokenizers',
                    'sentencepiece': 'sentencepiece', 'tiktoken': 'tiktoken', 'byt5': 'transformers'}.get(source)
        cached = self.inventory_cache
        inventory = [row for row in cached[1] if any(item['id'] == row['id'] for item in choices)] if cached and time.monotonic() - cached[0] < 30 else []
        for item in choices if not inventory else []:
            try:
                if cancel and cancel.is_set():
                    raise self._error('Tokenizer request cancelled', 409)
                meta = self._runtime_metadata(item, cancel)
                inventory.append({**item, 'libraries': {row['name']: row['version'] if row['installed'] else None
                                  for row in meta['libraries']}, '_detection': meta})
            except Exception:
                inventory.append({**item, 'libraries': {}, 'error': 'Metadata unavailable'})
        if not requested:
            self.inventory_cache = (time.monotonic(), inventory)
        selected = next((row for row in inventory if required and row['libraries'].get(required)), inventory[0])
        return selected, inventory

    def _stop(self):
        with self.lock:
            proc, self.process = self.process, None
            self.python_id = None
        if proc is not None:
            self.stop_process(proc)
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()
            for pipe in [proc.stdin, proc.stdout, proc.stderr]:
                try:
                    pipe.close()
                except (AttributeError, OSError, ValueError):
                    pass

    def _exchange(self, selected, request, cancel=None, timeout=30):
        if not self.exchange_lock.acquire(blocking=False):
            raise self._error('Tokenizer process is busy', 409)
        try:
            deadline = time.monotonic() + timeout
            with self.lock:
                if self.closed or (cancel and cancel.is_set()):
                    raise self._error('Tokenizer request cancelled', 409)
                restart = self.python_id != selected['id'] or self.process is None or self.process.poll() is not None
            if restart:
                self._stop()
                env = self.clean_env()
                env.update({'HF_HUB_OFFLINE': '1', 'TRANSFORMERS_OFFLINE': '1',
                            'HF_HUB_DISABLE_TELEMETRY': '1', 'TOKENIZERS_PARALLELISM': 'false'})
                proc = subprocess.Popen([selected['path'], '-I', '-S', '-B', '-u', str(RUNTIME_DIR / 'tokenizer_runtime.py'), '--stdio'],
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                    shell=False, cwd=str(ROOT), env=env, start_new_session=(os.name != 'nt'),
                    creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
                with self.lock:
                    self.process, self.python_id = proc, selected['id']
                    closed = self.closed or (cancel and cancel.is_set())
                if closed:
                    self._stop()
                    raise self._error('Tokenizer request cancelled', 409)
                # Consume diagnostics without retaining user text or pipe backpressure.
                def discard():
                    try:
                        while proc.stderr.read(4096):
                            pass
                    except (OSError, ValueError):
                        pass
                threading.Thread(target=discard, daemon=True).start()
            proc = self.process
            payload = (json.dumps(request, ensure_ascii=True) + '\n').encode('utf-8')
            if len(payload) > MAX_REQUEST:
                raise self._error('Tokenizer request exceeds size limit', 413)
            responses = queue.Queue(maxsize=1)
            def read_response():
                try:
                    responses.put(proc.stdout.readline(MAX_RESPONSE + 1))
                except (OSError, ValueError):
                    responses.put(b'')
            reader = threading.Thread(target=read_response, daemon=True)
            reader.start()
            write_done, write_failed = threading.Event(), threading.Event()
            def write_request():
                try:
                    proc.stdin.write(payload)
                    proc.stdin.flush()
                except (BrokenPipeError, OSError, ValueError):
                    write_failed.set()
                finally:
                    write_done.set()
            writer = threading.Thread(target=write_request, daemon=True)
            writer.start()
            while True:
                if self.closed or (cancel and cancel.is_set()):
                    self._stop()
                    raise self._error('Tokenizer request cancelled', 409)
                if time.monotonic() >= deadline:
                    self._stop()
                    raise self._error('Tokenizer request timed out', 504)
                if write_failed.is_set():
                    self._stop()
                    raise self._error('Tokenizer process could not receive the request', 503)
                try:
                    raw = responses.get(timeout=0.05)
                    break
                except queue.Empty:
                    continue
            writer.join(timeout=max(0, deadline - time.monotonic()))
            if not write_done.is_set() or write_failed.is_set() or time.monotonic() >= deadline:
                self._stop()
                raise self._error('Tokenizer request timed out', 504)
            if not raw or len(raw) > MAX_RESPONSE or not raw.endswith(b'\n'):
                self._stop()
                raise self._error('Invalid or oversized tokenizer response', 502)
            try:
                result = json.loads(raw)
                if not isinstance(result, dict) or type(result.get('ok')) is not bool:
                    raise ValueError()
                if result['ok'] and request.get('action') == 'run' and not isinstance(result.get('output'), str):
                    raise ValueError()
            except (ValueError, UnicodeError):
                self._stop()
                raise self._error('Invalid tokenizer response', 502)
            return result
        finally:
            self.exchange_lock.release()

    def detect(self, req):
        self.owner._validate(req, {'pythonId', 'refresh', 'source'})
        if not self.detect_lock.acquire(blocking=False):
            raise self._error('Tokenizer inspection is already running', 409)
        try:
            if req.get('refresh'):
                self.inventory_cache = None
            selected, interpreters = self._interpreters(req.get('pythonId', ''), req.get('source'))
            result = selected.get('_detection')
            if not result:
                raise self._error('Selected Python environment could not be inspected', 503)
            public = lambda row: {key: value for key, value in row.items() if key != '_detection'}
            return {**result, 'interpreters': [public(row) for row in interpreters], 'selected': {'pythonId': selected['id']}, 'python': public(selected)}
        finally:
            self.detect_lock.release()

    def start(self, req):
        if not isinstance(req, dict) or set(req) - {'jobId', 'pythonId', 'run'} or not isinstance(req.get('pythonId', ''), str):
            raise self._error('Invalid tokenizer job fields')
        job_id, run = req.get('jobId'), req.get('run')
        if not isinstance(job_id, str) or not re.fullmatch(r'[a-zA-Z0-9-]{16,64}', job_id) or not isinstance(run, dict):
            raise self._error('Invalid tokenizer job')
        if len(json.dumps(req, ensure_ascii=True).encode()) > MAX_REQUEST:
            raise self._error('Tokenizer request exceeds size limit', 413)
        with self.lock:
            now = time.monotonic()
            self.jobs = {key: job for key, job in self.jobs.items() if job['state'] == 'running' or now - job['updated'] < 120}
            self.cancelled = {key: at for key, at in self.cancelled.items() if now - at < 60}
            if self.closed or job_id in self.cancelled:
                raise self._error('Tokenizer request cancelled', 409)
            if self.active or job_id in self.jobs:
                raise self._error('Tokenizer is busy or job already exists', 409)
            if len(self.jobs) >= 16:
                del self.jobs[next(iter(self.jobs))]
            job = {'id': job_id, 'state': 'running', 'updated': now, 'cancel': threading.Event()}
            self.jobs[job_id], self.active = job, job_id
        def execute():
            try:
                selected, _ = self._interpreters(req.get('pythonId', ''), run.get('source'), job['cancel'])
                result = self._exchange(selected, {**run, 'action': 'run'}, cancel=job['cancel'])
                with self.lock:
                    job['result'] = result
                    job['python'] = {'id': selected['id'], 'path': selected['path'], 'version': selected['version']}
                    job['state'] = 'cancelled' if job['cancel'].is_set() else 'done' if result.get('ok') else 'failed'
            except Exception as exc:
                with self.lock:
                    job['state'] = 'cancelled' if job['cancel'].is_set() else 'failed'
                    job['result'] = {'ok': False, 'error': str(exc) if type(exc).__name__ == 'LocalToolsError' else 'Tokenizer execution failed'}
            finally:
                with self.lock:
                    job['updated'] = time.monotonic()
                    if self.active == job_id:
                        self.active = None
        thread = threading.Thread(target=execute, name='local-tokenizer', daemon=True)
        thread.start()
        return {'ok': True, 'jobId': job_id, 'state': 'running'}

    def job(self, req):
        self.owner._validate(req, {'jobId'})
        with self.lock:
            row = self.jobs.get(req.get('jobId'))
            if not row:
                raise self._error('Unknown tokenizer job', 404)
            return {'ok': True, 'job': {key: value for key, value in row.items() if key not in ('cancel', 'updated')}}

    def cancel(self, req):
        self.owner._validate(req, {'jobId'})
        job_id = req.get('jobId')
        if not isinstance(job_id, str) or not re.fullmatch(r'[a-zA-Z0-9-]{16,64}', job_id):
            raise self._error('Invalid tokenizer job')
        with self.lock:
            if len(self.cancelled) >= 64:
                self.cancelled.pop(next(iter(self.cancelled)))
            self.cancelled[job_id] = time.monotonic()
            job = self.jobs.get(job_id)
            if job and job['state'] == 'running':
                job['cancel'].set()
        return {'ok': True, 'jobId': job_id}

    def close(self):
        with self.lock:
            self.closed = True
            for job in self.jobs.values():
                job['cancel'].set()
        self._stop()
