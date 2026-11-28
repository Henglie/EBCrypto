"""Local-only tokenizer NDJSON worker. No models, engines or network bundled.

Launch with python -I -S tokenizer_runtime.py. Library imports happen only on
run. Parent process owns interpreter selection, cancellation and wall time.
"""
from __future__ import annotations

import contextlib
import gc
import hashlib
import importlib
import importlib.metadata
import io
import json
import os
from pathlib import Path
import re
import socket
import sys
import sysconfig
import tempfile

MAX_FILE = 32 * 1024 * 1024
MAX_TEXT = 65536
MAX_IDS = 65536
MAX_JSON = 1024 * 1024
MAX_DETAILS = 4096
MAX_OUTPUT = 1024 * 1024
MAX_MODELS = 256
MAX_DIR_ENTRIES = 2048
LIBRARIES = ('tokenizers', 'transformers', 'sentencepiece', 'tiktoken')
TIKTOKEN_NAMES = ('gpt2', 'r50k_base', 'p50k_base', 'p50k_edit', 'cl100k_base', 'o200k_base', 'o200k_harmony')
_loaded_key = None
_loaded = None
_site_initialization = {}


class Failure(Exception):
    def __init__(self, code, message):
        self.code, self.message = code, message
        super().__init__(message)


def _fail(code, message):
    raise Failure(code, message)


def initialize_site_paths():
    """Add actual installed package directories without executing site/.pth."""
    global _site_initialization
    base_paths = [Path(sys.base_prefix) / 'Lib' / 'site-packages',
                  Path(sys.base_prefix) / 'lib' / ('python%d.%d' % sys.version_info[:2]) / 'site-packages']
    # Python versions before 3.14 may report base_prefix under -S. Inspect the
    # executable's venv marker without loading site or running arbitrary hooks.
    # Do not resolve the executable symlink: POSIX venv/bin/python commonly
    # points to the base interpreter, and -S on <=3.13 may report base prefix.
    executable = Path(os.path.abspath(sys.executable))
    venv, include_system = None, False
    for prefix in (executable.parent, executable.parent.parent, Path(sys.prefix)):
        marker = prefix / 'pyvenv.cfg'
        if marker.is_file():
            try:
                with marker.open('r', encoding='utf-8') as stream:
                    config = stream.read(16385)
            except OSError:
                _fail('ENVIRONMENT_CONFIG', 'Unable to inspect the interpreter environment.')
            if len(config) > 16384:
                _fail('ENVIRONMENT_CONFIG', 'Interpreter environment configuration is oversized.')
            venv = prefix
            match = re.search(r'^\s*include-system-site-packages\s*=\s*(\S+)\s*$', config, re.MULTILINE | re.IGNORECASE)
            include_system = bool(match and match.group(1).lower() == 'true')
            break
    if venv is not None:
        paths = [venv / 'Lib' / 'site-packages',
                 venv / 'lib' / ('python%d.%d' % sys.version_info[:2]) / 'site-packages']
        if include_system:
            paths.extend(base_paths)
        else:
            forbidden = {os.path.normcase(os.path.abspath(path)) for path in base_paths}
            sys.path[:] = [value for value in sys.path if os.path.normcase(os.path.abspath(value)) not in forbidden]
    else:
        paths = [Path(value) for name in ('purelib', 'platlib') if (value := sysconfig.get_path(name))]
    added = []
    for path in paths:
        value = os.path.abspath(path)
        if path.is_dir() and value not in sys.path:
            sys.path.append(value)
            added.append(value)
    _site_initialization = {'venv': str(venv) if venv else None,
                            'includeSystemSitePackages': include_system if venv else True,
                            'packagePaths': list(dict.fromkeys(os.path.abspath(path) for path in paths if path.is_dir())),
                            'pthAndSiteHooksExecuted': False}
    return added


def _library_info():
    result = []
    for name in LIBRARIES:
        try:
            version = importlib.metadata.version(name)
            installed = True
        except importlib.metadata.PackageNotFoundError:
            version, installed = None, False
        result.append({'name': name, 'version': version, 'installed': installed,
                       'evidence': 'distribution-metadata; import/functionality not yet tested'})
    return result


def _hf_roots():
    base = Path(os.environ.get('HF_HOME') or Path(os.environ.get('XDG_CACHE_HOME') or Path.home() / '.cache') / 'huggingface')
    values = [os.environ.get('HF_HUB_CACHE'), os.environ.get('HUGGINGFACE_HUB_CACHE'),
              os.environ.get('TRANSFORMERS_CACHE'), str(base / 'hub')]
    return list(dict.fromkeys(str(Path(value).expanduser().resolve()) for value in values if value))


def _tiktoken_cache():
    value = os.environ.get('TIKTOKEN_CACHE_DIR', os.environ.get('DATA_GYM_CACHE_DIR'))
    if value == '':
        return None
    return Path(value).expanduser().resolve() if value else Path(tempfile.gettempdir()) / 'data-gym-cache'


def _tiktoken_urls(name):
    if name == 'gpt2':
        return ('https://openaipublic.blob.core.windows.net/gpt-2/encodings/main/vocab.bpe',
                'https://openaipublic.blob.core.windows.net/gpt-2/encodings/main/encoder.json')
    base = 'p50k_base' if name == 'p50k_edit' else 'o200k_base' if name == 'o200k_harmony' else name
    return ('https://openaipublic.blob.core.windows.net/encodings/' + base + '.tiktoken',)


def _bounded_entries(directory, remaining):
    try:
        with os.scandir(directory) as entries:
            for entry in entries:
                if remaining[0] <= 0:
                    return
                remaining[0] -= 1
                yield entry
    except (OSError, ValueError):
        return


def detect():
    initialize_site_paths()
    libraries = _library_info()
    available = {row['name']: row['installed'] for row in libraries}
    models, budget = [], [MAX_DIR_ENTRIES]
    for root in _hf_roots():
        for repo in _bounded_entries(root, budget):
            if len(models) >= MAX_MODELS or not repo.name.startswith('models--') or not repo.is_dir():
                continue
            model = repo.name[8:].replace('--', '/')
            for snapshot in _bounded_entries(Path(repo.path) / 'snapshots', budget):
                if len(models) >= MAX_MODELS:
                    break
                if snapshot.is_dir() and re.fullmatch(r'[a-fA-F0-9]{40,64}', snapshot.name):
                    models.append({'id': 'hf:' + model + '@' + snapshot.name,
                                   'label': model + ' @ ' + snapshot.name[:12],
                                   'source': 'huggingface', 'model': model,
                                   'revision': snapshot.name, 'path': snapshot.path,
                                   'state': 'snapshot-present; tokenizer-files-and-dependencies-unverified'})
    # Names are advertised candidates, not a claim that all installed versions
    # expose them or that cached vocabulary bytes passed integrity validation.
    cache = _tiktoken_cache()
    for name in TIKTOKEN_NAMES:
        if len(models) >= MAX_MODELS:
            break
        files = _tiktoken_urls(name)
        cached = cache is not None and all((cache / hashlib.sha1(url.encode()).hexdigest()).is_file() for url in files)
        models.append({'id': 'tiktoken:' + name, 'label': 'tiktoken / ' + name,
                       'source': 'tiktoken', 'model': name, 'cachePresent': cached,
                       'dependencyInstalled': available['tiktoken'],
                       'state': 'cache-files-present-unverified' if cached else 'cache-missing-no-download'})
    if len(models) < MAX_MODELS:
        models.append({'id': 'byt5:installed-default', 'label': 'ByT5 / installed Transformers defaults',
                       'source': 'byt5', 'model': 'byt5',
                       'dependencyInstalled': available['transformers'],
                       'state': 'installed-class-defaults; no remote model configuration'})
    return {'ok': True, 'libraries': libraries, 'models': models,
            'python': {'executable': sys.executable, 'version': sys.version.split()[0],
                       'isolated': bool(sys.flags.isolated), 'noSite': bool(sys.flags.no_site),
                       'siteInitialization': _site_initialization},
            'cachePaths': {'huggingface': _hf_roots(), 'tiktoken': str(cache) if cache is not None else None},
            'scan': {'modelLimit': MAX_MODELS, 'directoryEntryBudget': MAX_DIR_ENTRIES,
                     'remainingEntries': budget[0], 'truncated': budget[0] == 0 or len(models) >= MAX_MODELS},
            'offline': True, 'thirdPartyImportedForDetection': False}


def _read(path):
    path = Path(path)
    try:
        if not path.is_file():
            _fail('ASSET_MISSING', 'Required local tokenizer file is missing.')
        if path.stat().st_size > MAX_FILE:
            _fail('ASSET_LIMIT', 'Tokenizer file exceeds 32 MiB.')
        with path.open('rb') as stream:
            body = stream.read(MAX_FILE + 1)
        if len(body) > MAX_FILE:
            _fail('ASSET_LIMIT', 'Tokenizer file exceeds 32 MiB.')
        return body
    except Failure:
        raise
    except (OSError, ValueError):
        _fail('ASSET_READ', 'Unable to read local tokenizer file.')


def _json_file(path):
    try:
        return json.loads(_read(path))
    except Failure:
        raise
    except (ValueError, UnicodeError):
        _fail('ASSET_FORMAT', 'Local tokenizer configuration is not valid JSON.')


def _hf_location(model, revision):
    local = Path(model).expanduser()
    if local.is_dir():
        return local.resolve()
    if not re.fullmatch(r'[A-Za-z0-9._-]+/[A-Za-z0-9._-]+', model):
        _fail('MODEL_LOCAL_ONLY', 'Select a local directory or an existing cached model.')
    for root in _hf_roots():
        repo = Path(root) / ('models--' + model.replace('/', '--'))
        ref = revision or 'main'
        if re.fullmatch(r'[a-fA-F0-9]{40,64}', ref):
            commit = ref
        else:
            # Ref components may be branches, but must never escape cache.
            if not re.fullmatch(r'[A-Za-z0-9._/-]{1,200}', ref) or '..' in ref.split('/'):
                _fail('REVISION_INVALID', 'Invalid local model revision.')
            path = repo / 'refs' / ref
            if not path.is_file():
                continue
            raw = _read(path)
            if len(raw) > 256:
                _fail('REVISION_INVALID', 'Cached revision reference is invalid.')
            commit = raw.decode('ascii', errors='ignore').strip()
        if re.fullmatch(r'[a-fA-F0-9]{40,64}', commit):
            path = repo / 'snapshots' / commit
            if path.is_dir():
                return path.resolve()
    _fail('CACHE_MISSING', 'Model is not present in local cache. Automatic downloads are disabled.')


def _preflight_directory(directory):
    fingerprints = []
    # Only static tokenizer/configuration formats may be consumed; no Python or
    # model weights are evaluated. Check all such files in the model root.
    names = ('tokenizer', 'vocab', 'merges', 'spiece', 'sentencepiece', 'special_tokens',
             'added_tokens', 'tekken', 'qwen.tiktoken', 'ice_text', 'chat_template', 'config.json')
    budget = [MAX_DIR_ENTRIES]
    for entry in _bounded_entries(directory, budget):
        if not entry.is_file() or not entry.name.startswith(names):
            continue
        if Path(entry.name).suffix.lower() not in ('.json', '.txt', '.model', '.tiktoken', '.jinja'):
            continue
        stat = entry.stat()
        if stat.st_size > MAX_FILE:
            _fail('ASSET_LIMIT', 'Tokenizer file exceeds 32 MiB.')
        fingerprints.append((entry.name, stat.st_size, stat.st_mtime_ns))
    if budget[0] == 0:
        _fail('DIRECTORY_LIMIT', 'Model directory exceeds tokenizer scan budget.')
    return tuple(sorted(fingerprints))


def _import(name):
    try:
        return importlib.import_module(name)
    except (ImportError, OSError):
        _fail('DEPENDENCY_MISSING', 'Required installed Python library is unavailable: ' + name + '.')


def _byte_alphabet():
    values = list(range(33, 127)) + list(range(161, 173)) + list(range(174, 256))
    table = {chr(value): value for value in values}
    for value in range(256):
        if value not in values:
            table[chr(256 + sum(1 for old in range(value) if old not in values))] = value
    return table


BYTE_ALPHABET = _byte_alphabet()


def _decoder_capability(description, vocabulary, added):
    if isinstance(description, dict) and description.get('type') == 'ByteLevel':
        return {'kind': 'byte-level', 'strictUtf8': True, 'replacement': 'native-library-decoder'}
    serialized = json.dumps(description, ensure_ascii=True)
    byte_ids = {id: int(token[3:5], 16) for token, id in vocabulary.items()
                if re.fullmatch(r'<0x[0-9a-fA-F]{2}>', token) and id not in added}
    if 'ByteFallback' in serialized and len(set(byte_ids.values())) == 256:
        return {'kind': 'byte-fallback', 'strictUtf8': True,
                'replacement': 'native-library-decoder', '_byte_ids': byte_ids}
    return {'kind': 'native-text', 'strictUtf8': False, 'replacement': 'native-library-decoder'}


def _tiktoken_offline():
    library = _import('tiktoken')
    loader = importlib.import_module('tiktoken.load')
    def cached(blobpath, expected_hash=None):
        if not isinstance(blobpath, str) or not blobpath.startswith(('https://', 'http://')):
            _fail('TIKTOKEN_SOURCE', 'Only known cached tiktoken vocabulary sources are allowed.')
        cache = _tiktoken_cache()
        if cache is None:
            _fail('CACHE_DISABLED', 'tiktoken cache is disabled; downloads remain disabled.')
        path = cache / hashlib.sha1(blobpath.encode()).hexdigest()
        if not path.is_file():
            _fail('CACHE_MISSING', 'tiktoken vocabulary cache is missing. Downloads are disabled.')
        body = _read(path)
        if expected_hash and hashlib.sha256(body).hexdigest() != expected_hash:
            _fail('CACHE_INTEGRITY', 'Cached tiktoken vocabulary failed integrity validation.')
        return body
    def forbidden(*args, **kwargs):
        _fail('NETWORK_DISABLED', 'Tokenizer runtime does not download files.')
    # Replace both routes: a miss never reaches network, deletion, or cache write.
    loader.read_file_cached, loader.read_file = cached, forbidden
    registry = importlib.import_module('tiktoken.registry')
    registry.ENCODINGS.clear()
    return library


def _load(source, model, revision):
    global _loaded_key, _loaded
    location = None
    fingerprint = None
    if source in ('huggingface', 'byt5') and not (source == 'byt5' and model == 'byt5'):
        location = _hf_location(model, revision)
        fingerprint = _preflight_directory(location)
    elif source in ('tokenizer-json', 'sentencepiece'):
        location = Path(model).expanduser().resolve()
        if not location.is_file():
            _fail('ASSET_MISSING', 'Select an existing local tokenizer file.')
        stat = location.stat()
        if stat.st_size > MAX_FILE:
            _fail('ASSET_LIMIT', 'Tokenizer file exceeds 32 MiB.')
        fingerprint = (stat.st_size, stat.st_mtime_ns)
    elif source == 'tiktoken':
        if model not in TIKTOKEN_NAMES:
            _fail('MODEL_UNKNOWN', 'Select an explicitly listed tiktoken encoding.')
        cache = _tiktoken_cache()
        values = []
        for url in _tiktoken_urls(model):
            path = cache / hashlib.sha1(url.encode()).hexdigest() if cache else None
            try:
                stat = path.stat() if path else None
                values.append((stat.st_size, stat.st_mtime_ns) if stat else None)
            except OSError:
                values.append(None)
        fingerprint = (str(cache) if cache else None, tuple(values))
    key = (source, str(location) if location else model, revision, fingerprint)
    if _loaded_key == key:
        return _loaded
    _loaded, _loaded_key = None, None
    if 'tiktoken.registry' in sys.modules:
        sys.modules['tiktoken.registry'].ENCODINGS.clear()
    gc.collect()
    record = {'source': source, 'model': model, 'revision': revision,
              'specials': {}, 'ordinary_added': {}, 'decoder': None, 'location': str(location) if location else None}
    if source == 'tiktoken':
        if model not in TIKTOKEN_NAMES:
            _fail('MODEL_UNKNOWN', 'Select an explicitly listed tiktoken encoding.')
        library = _tiktoken_offline()
        try:
            codec = library.get_encoding(model)
        except Failure:
            raise
        except ValueError:
            _fail('MODEL_UNKNOWN', 'Unknown installed tiktoken encoding.')
        spellings = dict(codec._special_tokens)
        canonical = {id: codec.decode_single_token_bytes(id).decode('utf-8') for id in set(spellings.values())}
        record.update(codec=codec, specials=canonical, special_spellings=spellings,
                      vocabulary={value: key for key, value in codec._mergeable_ranks.items()},
                      decoder={'kind': 'tiktoken-bytes', 'strictUtf8': True, 'replacement': 'utf8-byte-stream'},
                      version=getattr(library, '__version__', 'unknown'), scope='bare encoding; no chat or billing')
    elif source == 'sentencepiece':
        library = _import('sentencepiece')
        codec = library.SentencePieceProcessor(model_proto=_read(location))
        specials, bytes_map = {}, {}
        for id in range(codec.get_piece_size()):
            token = codec.id_to_piece(id)
            if codec.is_control(id) or codec.is_unknown(id):
                specials[id] = token
            if codec.is_byte(id) and re.fullmatch(r'<0x[0-9a-fA-F]{2}>', token):
                bytes_map[id] = int(token[3:5], 16)
        record.update(codec=codec, specials=specials, count=codec.get_piece_size(),
                      decoder={'kind': 'raw-sentencepiece', 'strictUtf8': len(set(bytes_map.values())) == 256,
                               'replacement': 'native-sentencepiece; controls/unknown/normalization preserved', '_byte_ids': bytes_map},
                      version=getattr(library, '__version__', 'unknown'),
                      scope='raw SentencePiece model; explicit control matching only, NOT a model-specific/ChatGLM wrapper')
    elif source == 'tokenizer-json':
        library = _import('tokenizers')
        body = _read(location)
        descriptor = json.loads(body)
        codec = library.Tokenizer.from_buffer(body)
        codec.no_padding(); codec.no_truncation()
        added = codec.get_added_tokens_decoder()
        vocabulary = codec.get_vocab(with_added_tokens=True)
        record.update(codec=codec, vocabulary={id: token for token, id in vocabulary.items()},
                      specials={id: token.content for id, token in added.items() if token.special},
                      ordinary_added={id: token.content for id, token in added.items() if not token.special},
                      decoder=_decoder_capability(descriptor.get('decoder'), vocabulary, added),
                      version=getattr(library, '__version__', 'unknown'),
                      scope='bare tokenizer.json backend; no model wrapper; no padding/truncation/BOS/EOS')
    else:
        # Environment switches suppress model framework imports and network
        # discovery. No downloaded custom tokenizer code is ever trusted.
        os.environ.update(HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', USE_TORCH='0', USE_TF='0', USE_FLAX='0', TOKENIZERS_PARALLELISM='false')
        library = _import('transformers')
        if source == 'byt5':
            if model == 'byt5':
                codec = library.ByT5Tokenizer()
            else:
                codec = library.ByT5Tokenizer.from_pretrained(str(location), local_files_only=True)
        else:
            codec = library.AutoTokenizer.from_pretrained(str(location), local_files_only=True,
                                                          trust_remote_code=False, use_fast=True)
        if not hasattr(codec, 'encode') or not hasattr(codec, 'get_vocab'):
            _fail('BACKEND_LOAD', 'Installed tokenizer could not load the local assets.')
        vocabulary = codec.get_vocab()
        added = codec.added_tokens_decoder
        record.update(codec=codec, vocabulary={id: token for token, id in vocabulary.items()},
                      specials={id: str(codec.convert_ids_to_tokens(id)) for id in codec.all_special_ids},
                      ordinary_added={id: token.content for id, token in added.items() if not token.special},
                      version=getattr(library, '__version__', 'unknown'),
                      scope='installed ' + type(codec).__name__ + '; no chat template/BOS/EOS; remote code disabled')
        if type(codec).__name__ == 'ByT5Tokenizer':
            record['decoder'] = {'kind': 'byt5-bytes', 'strictUtf8': True,
                                 'replacement': 'native ByT5 ignores invalid UTF8; native spacing around extra tokens'}
        elif getattr(codec, 'is_fast', False):
            descriptor = json.loads(codec.backend_tokenizer.to_str())
            record['decoder'] = _decoder_capability(descriptor.get('decoder'), vocabulary, added)
        else:
            record['decoder'] = {'kind': 'native-text', 'strictUtf8': False,
                                 'replacement': 'native installed wrapper; strict byte validation unavailable'}
    spellings = record.get('special_spellings', {token: id for id, token in record['specials'].items()})
    record['pattern'] = re.compile('|'.join(re.escape(token) for token in sorted(spellings, key=len, reverse=True))) if spellings else None
    _loaded, _loaded_key = record, key
    return record


def _known(record, id):
    if record['source'] == 'sentencepiece':
        return id < record['count']
    return id in record['vocabulary'] or id in record['specials']


def _ids(value, record):
    if isinstance(value, str):
        if len(value.encode('utf-8')) > MAX_JSON:
            _fail('INPUT_LIMIT', 'Token JSON exceeds 1 MiB.')
        try:
            value = json.loads(value)
        except (ValueError, RecursionError):
            _fail('IDS_JSON', 'Expected a JSON token ID array.')
    if isinstance(value, dict):
        if any(key not in value or value[key] != record[key] for key in ('source', 'model', 'revision')):
            _fail('MODEL_MISMATCH', 'Token details belong to a different source, model or revision.')
        value = value.get('ids')
    if not isinstance(value, list) or len(value) > MAX_IDS:
        _fail('IDS_LIMIT', 'Expected at most 65536 token IDs.')
    if any(type(id) is not int or id < 0 for id in value):
        _fail('IDS_TYPE', 'Token IDs must be nonnegative integers, excluding booleans.')
    if any(not _known(record, id) for id in value):
        _fail('ID_UNKNOWN', 'Token ID is absent from the selected vocabulary.')
    return value


def _text(value):
    if not isinstance(value, str):
        _fail('TEXT_TYPE', 'Encoding input must be text.')
    try:
        body = value.encode('utf-8', errors='strict')
    except UnicodeError:
        _fail('TEXT_UNICODE', 'Input contains invalid Unicode surrogates.')
    if len(body) > MAX_TEXT:
        _fail('INPUT_LIMIT', 'Input text exceeds 65536 UTF-8 bytes.')
    return value


def _encode(record, text, special):
    codec, source = record['codec'], record['source']
    if special == 'reject' and record['pattern'] and record['pattern'].search(text):
        _fail('SPECIAL_REJECTED', 'Special token text was found; select literal or recognize explicitly.')
    if source == 'tiktoken':
        return codec.encode(text, allowed_special='all' if special == 'recognize' else set(),
                            disallowed_special='all' if special == 'reject' else ())
    if source == 'sentencepiece':
        if special != 'recognize' or not record['pattern']:
            return codec.encode(text, out_type=int)
        reverse = {token: id for id, token in record['specials'].items()}
        result, start = [], 0
        for match in record['pattern'].finditer(text):
            if match.start() > start:
                result.extend(codec.encode(text[start:match.start()], out_type=int))
            result.append(reverse[match.group()]); start = match.end()
        if start < len(text):
            result.extend(codec.encode(text[start:], out_type=int))
        return result
    if source == 'tokenizer-json':
        if not hasattr(codec, 'encode_special_tokens') and special == 'literal':
            _fail('UNSUPPORTED_SPECIAL_POLICY', 'Installed tokenizers cannot split specials without changing ordinary added tokens.')
        previous = getattr(codec, 'encode_special_tokens', False)
        try:
            codec.encode_special_tokens = special == 'literal'
            return codec.encode(text, add_special_tokens=False).ids
        finally:
            codec.encode_special_tokens = previous
    if special == 'literal' and record['ordinary_added'] and not getattr(codec, 'is_fast', False):
        _fail('UNSUPPORTED_SPECIAL_POLICY', 'Literal specials with ordinary added tokens need a verified installed fast tokenizer.')
    return codec.encode(text, add_special_tokens=False, split_special_tokens=(special == 'literal'))


def _strict_bytes(record, ids):
    capability = record['decoder']
    if not capability['strictUtf8']:
        _fail('UNSUPPORTED_ERRORS', 'This native text decoder has no verified complete byte representation; use native replacement decoding.')
    kind = capability['kind']
    if kind == 'tiktoken-bytes':
        chunks = [record['codec'].decode_bytes(ids)]
    elif kind == 'byt5-bytes':
        data = bytearray()
        for id in ids:
            if id in record['specials']:
                data.extend(record['specials'][id].encode('utf-8'))
            elif 3 <= id < 259:
                data.append(id - 3)
            else:
                _fail('UNSUPPORTED_ERRORS', 'ByT5 token has no verified byte mapping.')
        chunks = [bytes(data)]
    elif kind == 'byte-level':
        data = bytearray()
        for id in ids:
            token = record['vocabulary'].get(id, record['specials'].get(id))
            if not isinstance(token, str):
                _fail('UNSUPPORTED_ERRORS', 'Tokenizer piece has no verified byte mapping.')
            data.extend(bytes(BYTE_ALPHABET[ch] for ch in token) if all(ch in BYTE_ALPHABET for ch in token) else token.encode('utf-8'))
        chunks = [bytes(data)]
    else:
        mapping = capability['_byte_ids']
        chunks, part = [], bytearray()
        for id in ids:
            if id in mapping:
                part.append(mapping[id])
            elif part:
                chunks.append(bytes(part)); part.clear()
        if part:
            chunks.append(bytes(part))
    try:
        for chunk in chunks:
            chunk.decode('utf-8', errors='strict')
    except UnicodeError:
        _fail('INVALID_UTF8', 'The complete token byte sequence is not valid UTF-8.')


def _decode(record, ids, skip, errors):
    filtered = [id for id in ids if not (skip and id in record['specials'])]
    if errors == 'strict':
        _strict_bytes(record, filtered)
    if record['source'] == 'tiktoken':
        return record['codec'].decode(filtered, errors=errors)
    if record['source'] == 'sentencepiece':
        return record['codec'].decode(filtered)
    if record['source'] == 'tokenizer-json':
        return record['codec'].decode(filtered, skip_special_tokens=False)
    return record['codec'].decode(filtered, skip_special_tokens=False, clean_up_tokenization_spaces=False)


def _details(record, ids, skip, errors):
    if len(ids) > MAX_DETAILS:
        _fail('DETAIL_LIMIT', 'Detailed output is limited to 4096 tokens.')
    pieces = []
    for id in ids:
        byte_hex = None
        if record['source'] == 'tiktoken':
            byte_hex = record['codec'].decode_single_token_bytes(id).hex()
            token = record['specials'].get(id)
        elif record['source'] == 'sentencepiece':
            token = record['codec'].id_to_piece(id)
        else:
            token = record['vocabulary'].get(id)
        pieces.append({'id': id, 'vocabulary': token, 'bytesHex': byte_hex,
                       'special': id in record['specials']})
    return {'source': record['source'], 'model': record['model'], 'revision': record['revision'],
            'ids': ids, 'count': len(ids), 'decoded': _decode(record, ids, skip, errors), 'tokens': pieces}


def _run(req):
    if not isinstance(req, dict):
        _fail('REQUEST_TYPE', 'Request must be a JSON object.')
    source = req.get('source')
    if source not in ('huggingface', 'tokenizer-json', 'tiktoken', 'sentencepiece', 'byt5'):
        _fail('SOURCE_INVALID', 'Unsupported tokenizer source.')
    model = req.get('model')
    if not isinstance(model, str) or not model or len(model) > 4096 or '\0' in model:
        _fail('MODEL_INVALID', 'A valid local model or encoding name is required.')
    revision = req.get('revision')
    if revision is not None and (not isinstance(revision, str) or len(revision) > 256):
        _fail('REVISION_INVALID', 'Invalid model revision.')
    direction, special, skip, errors, output = req.get('dir'), req.get('special', 'reject'), req.get('skipSpecial', False), req.get('errors', 'strict'), req.get('output', 'ids')
    if direction not in ('encode', 'decode') or special not in ('reject', 'literal', 'recognize') or type(skip) is not bool or errors not in ('strict', 'replace') or output not in ('ids', 'details'):
        _fail('OPTION_INVALID', 'Unsupported tokenizer option.')
    # Validate request budgets before any heavy library import or model load.
    try:
        if len(json.dumps(req, ensure_ascii=True, allow_nan=False).encode('utf-8')) > MAX_JSON:
            _fail('INPUT_LIMIT', 'JSON request exceeds 1 MiB.')
    except (ValueError, TypeError, RecursionError):
        _fail('REQUEST_JSON', 'Request is not valid bounded JSON.')
    value = req.get('input')
    if direction == 'encode':
        value = _text(value)
    elif not isinstance(value, (str, list, dict)):
        _fail('IDS_TYPE', 'Decode input must be a JSON ID array.')
    elif isinstance(value, list):
        if len(value) > MAX_IDS:
            _fail('IDS_LIMIT', 'Expected at most 65536 token IDs.')
        if any(type(id) is not int or id < 0 for id in value):
            _fail('IDS_TYPE', 'Token IDs must be nonnegative integers, excluding booleans.')
    initialize_site_paths()
    record = _load(source, model, revision)
    if direction == 'encode':
        ids = _ids(_encode(record, value, special), record)
        result = _details(record, ids, skip, errors) if output == 'details' else ids
        text = json.dumps(result, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    else:
        ids = _ids(value, record)
        text = json.dumps(_details(record, ids, skip, errors), ensure_ascii=False, separators=(',', ':')) if output == 'details' else _decode(record, ids, skip, errors)
    if not isinstance(text, str) or len(text.encode('utf-8', errors='strict')) > MAX_OUTPUT:
        _fail('OUTPUT_LIMIT', 'Tokenizer output exceeds 1 MiB.')
    return {'ok': True, 'output': text, 'backend': {
        'source': source, 'libraryVersion': record['version'], 'scope': record['scope'],
        'decoder': {key: value for key, value in record['decoder'].items() if not key.startswith('_')},
        'offline': True, 'automaticSpecialTokens': False, 'normalization': 'native tokenizer rules; lossless text roundtrip is not guaranteed'}}


@contextlib.contextmanager
def _offline_sockets():
    original_connect, original_ex = socket.socket.connect, socket.socket.connect_ex
    original_dns = socket.getaddrinfo
    def reject(*args, **kwargs):
        _fail('NETWORK_DISABLED', 'Network access is disabled in the tokenizer worker.')
    socket.socket.connect, socket.socket.connect_ex, socket.getaddrinfo = reject, reject, reject
    try:
        yield
    finally:
        socket.socket.connect, socket.socket.connect_ex, socket.getaddrinfo = original_connect, original_ex, original_dns


def run(req):
    try:
        with contextlib.redirect_stdout(sys.stderr), _offline_sockets():
            return _run(req)
    except Failure as error:
        return {'ok': False, 'error': error.message, 'code': error.code}
    except Exception as error:
        # Never expose third-party exception text: it can contain request text,
        # local file contents or paths. Supervisor can report this stable code.
        print('[tokenizer-runtime] backend failure: ' + type(error).__name__, file=sys.stderr)
        return {'ok': False, 'error': 'Installed tokenizer could not complete the request.', 'code': 'BACKEND_FAILURE'}


def _response(value):
    try:
        body = json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode('utf-8')
    except (ValueError, UnicodeError, TypeError):
        body = b'{"ok":false,"code":"RESPONSE_ENCODING","error":"Unable to encode tokenizer response."}'
    # Envelope overhead must not produce unbounded protocol lines either.
    if len(body) > MAX_OUTPUT + 16384:
        body = b'{"ok":false,"code":"RESPONSE_LIMIT","error":"Tokenizer response exceeds protocol limit."}'
    sys.stdout.buffer.write(body + b'\n'); sys.stdout.buffer.flush()


def main():
    initialize_site_paths()
    if sys.argv[1:] == ['--detect']:
        _response(detect())
        return
    while True:
        line = sys.stdin.buffer.readline(MAX_JSON + 2)
        if not line:
            break
        if len(line) > MAX_JSON:
            while line and not line.endswith(b'\n'):
                line = sys.stdin.buffer.readline(MAX_JSON + 2)
            _response({'ok': False, 'code': 'INPUT_LIMIT', 'error': 'JSON request exceeds 1 MiB.'})
            continue
        try:
            request = json.loads(line.decode('utf-8'), parse_constant=lambda value: (_ for _ in ()).throw(ValueError()))
            if not isinstance(request, dict):
                _fail('REQUEST_TYPE', 'Request must be a JSON object.')
            action = request.get('action')
            if action == 'detect':
                _response(detect())
            elif action == 'run':
                _response(run(request))
            else:
                _response({'ok': False, 'code': 'ACTION_INVALID', 'error': 'Unsupported tokenizer action.'})
        except Failure as error:
            _response({'ok': False, 'code': error.code, 'error': error.message})
        except (ValueError, UnicodeError, RecursionError):
            _response({'ok': False, 'code': 'REQUEST_JSON', 'error': 'Expected a bounded UTF-8 JSON object.'})
        except Exception:
            _response({'ok': False, 'code': 'DETECT_FAILURE', 'error': 'Unable to inspect the local tokenizer environment.'})


if __name__ == '__main__':
    main()
