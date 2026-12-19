"""Optional English dictation using a local faster-whisper installation.

Host settings (never taken from HTTP): T04_ASR_PYTHON and T04_ASR_MODEL
may name an absolute local python.exe and a complete local CTranslate2
Whisper directory. Audio passes through stdin only. No model downloads.
"""
import os
from pathlib import Path
import re
import subprocess
import sys
import threading

_SLOT = threading.BoundedSemaphore(1)
_MIN, _MAX = 12800, 480000  # 0.4–15 seconds, 16 kHz mono signed 16-bit PCM
_RETRY = 'Could not hear a clear English question. Please try again or type it.'
_UNAVAILABLE = 'Local dictation unavailable. Use browser dictation or type your question.'
_WORDS = ('Bagong House, Gude Temple, Dazhimen Station, Pinghe Packing Factory, '
          'Lihuangpi Road, Hankou, Zhan Tianyou, Kin Cheng Bank, Wuhan.')


def _local(path):
    """Resolve only fixed-drive locations, including the target of a junction."""
    import ctypes
    if not path.is_absolute() or not re.fullmatch(r'[A-Za-z]:', path.drive):
        return None
    if ctypes.windll.kernel32.GetDriveTypeW(path.anchor) != 3:
        return None
    try:
        real = path.resolve(strict=True)
    except (OSError, RuntimeError):
        return None
    if (re.fullmatch(r'[A-Za-z]:', real.drive)
            and ctypes.windll.kernel32.GetDriveTypeW(real.anchor) == 3):
        return real


def _runtime():
    if os.name != 'nt':
        return None
    home = Path.home()
    root = home / 'AppData' / 'Local'
    custom = os.environ.get('T04_ASR_PYTHON')
    choices = []
    for version in ('3.14', '3.13', '3.12', '3.11'):
        choices.append(root / 'Python' / ('pythoncore-' + version + '-64') / 'python.exe')
        choices.append(root / 'Programs' / 'Python' / ('Python' + version.replace('.', '')) / 'python.exe')
    for candidate in ([Path(custom)] if custom else choices):
        exe = _local(candidate)
        if not exe or exe.name.lower() != 'python.exe' or not exe.is_file():
            continue
        package_dir = _local((exe.parent.parent if exe.parent.name.lower() == 'scripts'
                              else exe.parent) / 'Lib' / 'site-packages')
        if package_dir and all(_local(package_dir / name / '__init__.py') for name in
                               ('faster_whisper', 'ctranslate2', 'numpy', 'tokenizers', 'av')):
            break
    else:
        return None
    custom = os.environ.get('T04_ASR_MODEL')
    hub = home / '.cache' / 'huggingface' / 'hub'
    models = []
    if custom:
        models.append(Path(custom))
    else:
        for size in ('tiny', 'base', 'small'):
            folder = _local(hub / ('models--Systran--faster-whisper-' + size) / 'snapshots')
            if folder and folder.is_dir():
                models.extend(sorted(p for p in folder.iterdir() if re.fullmatch('[a-f0-9]{40}', p.name)))
    for candidate in models:
        model = _local(candidate)
        if not model or not model.is_dir():
            continue
        required = [('model.bin', 30000000), ('tokenizer.json', 100000),
                    ('config.json', 50), ('vocabulary.txt', 10000)]
        if all((f := _local(model / name)) and f.is_file() and f.stat().st_size >= minimum
               for name, minimum in required):
            return exe, package_dir, model


def available():
    try:
        return _runtime() is not None
    except (OSError, RuntimeError, ValueError):
        return False


def transcribe(pcm: bytes) -> str:
    if not isinstance(pcm, bytes) or len(pcm) % 2 or not _MIN <= len(pcm) <= _MAX:
        raise ValueError('Record 0.4 to 15 seconds of English audio.')
    if not _SLOT.acquire(blocking=False):
        raise ValueError('Another recording is being transcribed. Try again shortly.')
    try:
        runtime = _runtime()
        if not runtime:
            raise ValueError(_UNAVAILABLE)
        exe, packages, model = runtime
        # Do not inherit the workstation's API keys or proxy credentials.
        env = {k: os.environ[k] for k in ('USERPROFILE', 'SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP',
                                           'PROGRAMDATA', 'LOCALAPPDATA', 'APPDATA', 'PROGRAMFILES',
                                           'PROGRAMFILES(X86)', 'PROCESSOR_ARCHITECTURE', 'NUMBER_OF_PROCESSORS')
               if k in os.environ}
        env.update(PATH=os.pathsep.join((str(exe.parent), str(Path(os.environ['SYSTEMROOT']) / 'System32'))),
                   HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1',
                   TOKENIZERS_PARALLELISM='false', OMP_NUM_THREADS='4', OPENBLAS_NUM_THREADS='1')
        # Isolated interpreter, no current-directory or user imports, no startup
        # scripts, no persisted audio or cached transcripts. Never run a shell.
        proc = subprocess.run([str(exe), '-I', '-B', '-S', '-X', 'utf8', str(Path(__file__).resolve()),
                               '--worker', str(packages), str(model)], input=pcm,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                              cwd=str(exe.parent), env=env, timeout=20,
                              creationflags=subprocess.CREATE_NO_WINDOW)
        if proc.returncode:
            raise ValueError(_UNAVAILABLE)
        text = proc.stdout.decode('utf-8', errors='replace').strip()
        if (not re.search('[A-Za-z]{2}', text) or len(text) > 140
                or re.search(r'[\x00-\x1f<>\ufffd]', text)):
            raise ValueError(_RETRY)
        return text
    except subprocess.TimeoutExpired:
        raise ValueError('Local dictation timed out. Try a shorter question.') from None
    except (OSError, RuntimeError):
        raise ValueError(_UNAVAILABLE) from None
    finally:
        _SLOT.release()


def _worker(packages, model_dir):
    def offline(event, args):
        if event in ('socket.connect', 'socket.getaddrinfo', 'socket.sendto', 'socket.gethostbyname'):
            raise PermissionError('Network is disabled for dictation')
    sys.addaudithook(offline)
    sys.path.append(packages)
    import numpy as np

    pcm = sys.stdin.buffer.read(_MAX + 1)
    if len(pcm) % 2 or not _MIN <= len(pcm) <= _MAX:
        return
    data = np.frombuffer(pcm, dtype='<i2').astype(np.float32) / 32768
    data -= data.mean()
    rms = np.sqrt(np.mean(data[:len(data)//320*320].reshape(-1, 320) ** 2, axis=1))
    if np.count_nonzero(rms > 0.002) < 8 or np.percentile(rms, 95) < 0.002:
        return
    from faster_whisper import WhisperModel
    model = WhisperModel(model_dir, device='cpu', compute_type='int8', cpu_threads=4,
                         num_workers=1, local_files_only=True)
    segments, _ = model.transcribe(data, language='en', task='transcribe', beam_size=3,
                                   temperature=0, without_timestamps=True, max_new_tokens=65,
                                   initial_prompt=_WORDS, condition_on_previous_text=False)
    text = ' '.join(s.text.strip() for s in segments if
                    s.no_speech_prob < 0.75 and s.avg_logprob > -1.15)
    if text and text.lower().strip(' .') not in (
            'thank you', 'thanks for watching', 'thank you for watching', 'you', 'bye',
            _WORDS.lower().strip(' .')):
        sys.stdout.buffer.write(text.encode('utf-8'))


if __name__ == '__main__' and len(sys.argv) == 4 and sys.argv[1] == '--worker':
    _worker(sys.argv[2], sys.argv[3])
