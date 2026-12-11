"""Clean every site audio file: remove hum, trim silence and end clicks, even loudness, one format."""
import os, sys, subprocess, tempfile
import numpy as np
import librosa
import soundfile as sf

TEACH, SITE_AUDIO = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else (None, None)
SR = 44100
TARGET_DB = -18.0      # loudness of the voiced part (RMS, dBFS)
PEAK_MAX = 10 ** (-1.0 / 20)
LEAD, TAIL = 0.20, 0.30


def clean(src, dst):
    # 1. decode + 100 Hz high-pass (removes hum, keeps the voice)
    tmp = tempfile.mktemp(suffix='.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', 'highpass=f=100:poles=2,highpass=f=100:poles=2',
                    '-ac', '1', '-ar', str(SR), tmp], check=True)
    y, _ = librosa.load(tmp, sr=SR)
    os.remove(tmp)
    # 2. find speech by VOICE, not loudness: voiced frames (pitch found) that are also loud.
    #    Clicks, bumps and breaths have no pitch, so they fall outside. Margins keep the consonants.
    y16 = librosa.resample(y, orig_sr=SR, target_sr=16000)
    f0, voiced, _ = librosa.pyin(y16, fmin=120, fmax=600, sr=16000, frame_length=1024, hop_length=160)
    e = librosa.feature.rms(y=y16, frame_length=1024, hop_length=160)[0][: len(voiced)]
    edb = 20 * np.log10(e + 1e-9)
    ok = voiced & (edb > np.percentile(edb[voiced], 90) - 30) if voiced.any() else voiced
    idx = np.where(ok)[0]
    start, end = int(idx[0] * 0.01 * SR), int((idx[-1] + 1) * 0.01 * SR)
    a, b = max(0, start - int(LEAD * SR)), min(len(y), end + int(TAIL * SR))
    y = y[a:b].copy()
    # 3. quiet the gaps between words (soft gate, -20 dB) so hum does not show
    hop = 256
    rms = librosa.feature.rms(y=y, frame_length=1024, hop_length=hop)[0]
    db = 20 * np.log10(rms + 1e-9)
    thr = np.percentile(db, 95) - 35
    gain = np.where(db > thr, 1.0, 0.1)
    gain = np.convolve(gain, np.ones(9) / 9, mode='same')  # smooth the gate
    y = y * np.interp(np.arange(len(y)), np.arange(len(gain)) * hop, gain)
    # 4. fades
    fi, fo = int(0.02 * SR), int(0.08 * SR)
    y[:fi] *= np.linspace(0, 1, fi)
    y[-fo:] *= np.linspace(1, 0, fo)
    # 5. even loudness on the voiced part, then a peak limit
    loud = rms[db > thr]
    cur = 20 * np.log10(np.sqrt(np.mean(loud ** 2)) + 1e-9)
    y = y * 10 ** ((TARGET_DB - cur) / 20)
    pk = np.max(np.abs(y))
    if pk > PEAK_MAX:
        y = y * (PEAK_MAX / pk)
    # 6. one format: mp3, mono, 44.1 kHz, 96 kbps
    wav = tempfile.mktemp(suffix='.wav')
    sf.write(wav, y, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '96k', '-ac', '1', '-ar', str(SR), dst], check=True)
    os.remove(wav)
    return start / SR, (len(y) / SR)


if __name__ == '__main__':
    teacher = {f for f in os.listdir(TEACH) if f.endswith('.mp3')}
    for f in sorted(os.listdir(SITE_AUDIO)):
        if not f.endswith('.mp3'):
            continue
        src = os.path.join(TEACH, f) if f in teacher else os.path.join(SITE_AUDIO, f)
        tmp_src = src
        if src.startswith(SITE_AUDIO):  # TTS: process from a copy, since we overwrite in place
            tmp_src = tempfile.mktemp(suffix='.mp3')
            with open(src, 'rb') as r, open(tmp_src, 'wb') as w:
                w.write(r.read())
        lead, dur = clean(tmp_src, os.path.join(SITE_AUDIO, f))
        print(f"{f:10s} {'teacher' if f in teacher else 'tts':7s} old lead {lead:4.2f}s -> new length {dur:4.2f}s")
