import json
import os
import subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
ORIG_FLAC = ROOT / "public" / "og_song" / "知更鸟 _ HOYO-MiX _ Chevy - 希望有羽毛和翅膀.flac"
LOWF_FLAC = ROOT / "public" / "og_song" / "知更鸟 _ HOYO-MiX - 希望有羽毛和翅膀 (低频听障公益版).flac"

IMG_DIR = ROOT / "public" / "images"
AUDIO_DIR = ROOT / "public" / "audio"
SLICE_DIR = AUDIO_DIR / "slices"
DATA_OUT = ROOT / "src" / "data" / "audioAnalysis.json"

SR = 44100
LAG_SAMPLES = 256  # lowf lags orig by 256 samples (5.80 ms, exact linear-phase half-window)

SLICES = [
    {
        "id": "intro",
        "label": "切片 01 · 静谧前奏",
        "title": "把沉在水面下的前奏轻托上来",
        "subtitle": "00:00 – 00:18",
        "start": 0,
        "end": 18,
        "focus": "极弱音抬升（最高 +16 dB）与中低频温暖聚焦",
        "description": "原版前奏为了营造空灵留白，音量低至 -25 ~ -31 dBFS；对听阈抬高的听障者而言，这段钢琴与轻声铺垫几乎完全跌落到“听不见”的寂静区。公益版用宽动态范围压缩将其稳稳托举到 -13.5 dBFS 左右，同时让 125–630 Hz 骨架比 4 kHz 以上高频多抬升数分贝。",
    },
    {
        "id": "prechorus",
        "label": "切片 02 · 导歌落差",
        "title": "情绪骤降与副歌引爆之间，不再断层",
        "subtitle": "00:45 – 01:03",
        "start": 45,
        "end": 63,
        "focus": "骤弱呼吸感补偿（+7.7 dB）→ 切入副歌平稳衔接",
        "description": "47–55 秒处原版故意抽离配器、音量骤降到 -21 dBFS 来蓄力，紧接着 57 秒副歌爆发飙升 10 dB 以上。公益版在蓄力段抬升中低频人声与和声，在副歌切入时温柔收住峰值，让旋律起伏可被完整追随而不忽隐忽现。",
    },
    {
        "id": "chorus1",
        "label": "切片 03 · 副歌高潮",
        "title": "给华丽高潮装上“温柔天花板”",
        "subtitle": "01:05 – 01:27",
        "start": 65,
        "end": 87,
        "focus": "高潮峰值保护（-1.5 ~ -1.9 dB）与削峰防失真",
        "description": "感音神经性听损常伴随“响度重振”——轻音听不清，响音却一样甚至更刺耳。在配器最密集的第一段副歌，公益版反而比原版低 1.5–1.9 dB，削减轰耳的极低频（50–80 Hz）与微刺的高频，并严格限幅在 0.00 dBFS 避免助听器削波失真。",
    },
    {
        "id": "bridge",
        "label": "切片 04 · 静谧桥段",
        "title": "微弱情感不消失，中低频轮廓更立体",
        "subtitle": "02:29 – 02:49",
        "start": 149,
        "end": 169,
        "focus": "分频段倾向（160–630 Hz 比高频多增益 ~2.6 dB）",
        "description": "第二段副歌后进入细腻的桥段（150–162 秒），原版响度从 -9.6 dB 跌落至 -18.4 dB。公益版不仅抹平了响度悬崖，还在这里展现出清晰的分频倾斜：中低频暖声段抬升达 +5.6 dB，而 2–8 kHz 高频仅抬升 +3.0 dB，确保听感温润不刺耳。",
    },
    {
        "id": "climax_outro",
        "label": "切片 05 · 终章到尾声",
        "title": "跨越 13 dB 响度悬崖的温柔收束",
        "subtitle": "03:22 – 03:47",
        "start": 202,
        "end": 227,
        "focus": "全曲最响（-2.7 dB）直落极轻尾声（+24.5 dB）的教科书对比",
        "description": "这是最震撼的一段对比：202–209 秒是全曲最响的终极高潮，210 秒瞬间跌入极轻的尾声。原版落差高达 13–30 dB，若按高潮调好音量，听障者会彻底丢失最后 18 秒的余韵；公益版则将高潮轻压、将尾声温柔托起，整段平滑落在同一黄金舒适窗内。",
    },
]

ISO_CENTERS = [
    25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630,
    800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000,
]


def load_pcm_stereo(path: Path, sr: int = SR) -> np.ndarray:
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(path),
        "-map", "0:a", "-f", "f32le", "-ac", "2", "-ar", str(sr), "-",
    ]
    raw = subprocess.check_output(cmd)
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def write_audio_from_pcm(arr: np.ndarray, out_path: Path, codec_args: list[str], sr: int = SR):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    # Clip safely to [-1, 1] before exporting 16-bit/AAC
    clipped = np.clip(arr, -0.9999, 0.9999).astype(np.float32)
    cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-f", "f32le", "-ar", str(sr), "-ac", "2", "-i", "-",
        *codec_args, str(out_path),
    ]
    proc = subprocess.run(cmd, input=clipped.tobytes(), check=True)
    return proc


def apply_edge_fade(arr: np.ndarray, fade_in: bool, fade_out: bool, ms: float = 25.0) -> np.ndarray:
    out = arr.copy()
    n_fade = min(int(SR * ms / 1000.0), len(out) // 4)
    if n_fade <= 1:
        return out
    ramp = np.linspace(0.0, 1.0, n_fade, dtype=np.float32)[:, None]
    if fade_in:
        out[:n_fade] *= ramp
    if fade_out:
        out[-n_fade:] *= ramp[::-1]
    return out


def db(x: float, floor: float = -80.0) -> float:
    return float(max(floor, 20.0 * np.log10(max(x, 1e-12))))


def db_power(p: float, floor: float = -120.0) -> float:
    return float(max(floor, 10.0 * np.log10(max(p, 1e-20))))


def avg_psd(mono: np.ndarray, win_size: int = 8192, hop: int = 4096):
    win = np.hanning(win_size).astype(np.float64)
    win_norm = np.sum(win ** 2)
    freqs = np.fft.rfftfreq(win_size, 1.0 / SR)
    acc = np.zeros(len(freqs), dtype=np.float64)
    cnt = 0
    for i in range(0, max(1, len(mono) - win_size + 1), hop):
        seg = mono[i : i + win_size]
        if len(seg) < win_size:
            seg = np.pad(seg, (0, win_size - len(seg)))
        spec = np.fft.rfft(seg * win)
        acc += (np.abs(spec) ** 2) / win_norm
        cnt += 1
    return freqs, acc / max(cnt, 1)


def third_octave_comparison(mono_o: np.ndarray, mono_l: np.ndarray):
    freqs, po = avg_psd(mono_o, 16384, 8192)
    _, pl = avg_psd(mono_l, 16384, 8192)
    # Normalize reference so 0 dB is peak band of orig
    ref_max = max(np.max(po), np.max(pl), 1e-12)
    out = []
    for fc in ISO_CENTERS:
        f1, f2 = fc / (2 ** (1 / 6)), fc * (2 ** (1 / 6))
        mask = (freqs >= f1) & (freqs < f2)
        eo = float(np.sum(po[mask]))
        el = float(np.sum(pl[mask]))
        out.append({
            "fc": fc,
            "origDb": round(db_power(eo / ref_max), 2),
            "lowfDb": round(db_power(el / ref_max), 2),
            "diffDb": round(10.0 * np.log10((el + 1e-20) / (eo + 1e-20)), 2),
        })
    return out


def compute_waveform_bins(stereo: np.ndarray, num_bins: int):
    mono = stereo.mean(axis=1)
    n = len(mono)
    edges = np.linspace(0, n, num_bins + 1, dtype=int)
    peaks = []
    rms_list = []
    for i in range(num_bins):
        seg = mono[edges[i] : edges[i + 1]]
        if len(seg) == 0:
            peaks.append(0.0)
            rms_list.append(0.0)
        else:
            peaks.append(round(float(np.max(np.abs(seg))), 4))
            rms_list.append(round(float(np.sqrt(np.mean(seg ** 2))), 4))
    return {"peaks": peaks, "rms": rms_list}


def compute_spectrogram_pair(mono_o: np.ndarray, mono_l: np.ndarray, cols: int = 120, rows: int = 56):
    """Log-frequency spectrogram from 35 Hz to 14000 Hz, quantized to 0..255 for compact JSON."""
    win_size = 4096
    win = np.hanning(win_size).astype(np.float64)
    freqs = np.fft.rfftfreq(win_size, 1.0 / SR)
    f_edges = np.geomspace(35.0, 14000.0, rows + 1)
    f_centers = np.sqrt(f_edges[:-1] * f_edges[1:])

    n = min(len(mono_o), len(mono_l))
    starts = np.linspace(0, max(0, n - win_size), cols, dtype=int)

    spec_o = np.zeros((rows, cols), dtype=np.float64)
    spec_l = np.zeros((rows, cols), dtype=np.float64)

    bin_masks = []
    for r in range(rows):
        m = (freqs >= f_edges[r]) & (freqs < f_edges[r + 1])
        if not np.any(m):
            idx = int(np.argmin(np.abs(freqs - f_centers[r])))
            m = np.zeros(len(freqs), dtype=bool)
            m[idx] = True
        bin_masks.append(m)

    for c, st in enumerate(starts):
        so = mono_o[st : st + win_size]
        sl = mono_l[st : st + win_size]
        if len(so) < win_size:
            so = np.pad(so, (0, win_size - len(so)))
            sl = np.pad(sl, (0, win_size - len(sl)))
        po = np.abs(np.fft.rfft(so * win)) ** 2
        pl = np.abs(np.fft.rfft(sl * win)) ** 2
        for r, m in enumerate(bin_masks):
            spec_o[r, c] = np.mean(po[m])
            spec_l[r, c] = np.mean(pl[m])

    # Convert to dB relative to slice max
    ref = max(float(np.max(spec_o)), float(np.max(spec_l)), 1e-12)
    db_o = 10.0 * np.log10((spec_o + 1e-20) / ref)
    db_l = 10.0 * np.log10((spec_l + 1e-20) / ref)
    diff = np.clip(db_l - db_o, -15.0, 15.0)

    # Quantize db_o and db_l from [-72, 0] -> [0, 255]
    def quant_db(mat):
        norm = np.clip((mat + 72.0) / 72.0, 0.0, 1.0)
        return np.round(norm * 255).astype(int).tolist()

    # Quantize diff from [-15, +15] -> [0, 255] (128 = 0 dB)
    diff_q = np.round(np.clip((diff + 15.0) / 30.0, 0.0, 1.0) * 255).astype(int).tolist()

    return {
        "rows": rows,
        "cols": cols,
        "minFreq": 35,
        "maxFreq": 14000,
        "dbRange": [-72, 0],
        "diffRange": [-15, 15],
        "freqTicks": [50, 125, 250, 500, 1000, 2000, 4000, 8000, 12000],
        "orig": quant_db(db_o),
        "lowf": quant_db(db_l),
        "diff": diff_q,
    }


def extract_covers():
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    for src, dst in [
        (ORIG_FLAC, IMG_DIR / "cover-original.jpg"),
        (LOWF_FLAC, IMG_DIR / "cover-lowfreq.jpg"),
    ]:
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-map", "0:v:0", "-frames:v", "1", str(dst)],
            check=True,
        )
    print("Extracted album covers.")


def main():
    print("Extracting embedded album covers...")
    extract_covers()

    print("Decoding both FLAC files at 44.1kHz stereo...")
    orig_raw = load_pcm_stereo(ORIG_FLAC, SR)
    lowf_raw = load_pcm_stereo(LOWF_FLAC, SR)

    # Measure raw peaks before alignment
    orig_raw_peak = float(np.max(np.abs(orig_raw)))
    lowf_raw_peak = float(np.max(np.abs(lowf_raw)))

    # Align: lowf is delayed by LAG_SAMPLES (256 samples = 5.80 ms) relative to orig
    orig = orig_raw[:-LAG_SAMPLES]
    lowf = lowf_raw[LAG_SAMPLES:]
    n = min(len(orig), len(lowf))
    orig = orig[:n]
    lowf = lowf[:n]
    duration = n / SR
    print(f"Aligned length: {n} samples ({duration:.2f} s)")

    # Verify post-alignment correlation
    overall_corr = float(np.corrcoef(orig.mean(axis=1), lowf.mean(axis=1))[0, 1])
    print(f"Overall aligned correlation: {overall_corr:.5f}")

    # Export aligned full tracks as high-quality 256kbps M4A (identical priming delay -> 0 relative lag)
    print("Exporting aligned full tracks (M4A 256kbps)...")
    write_audio_from_pcm(orig, AUDIO_DIR / "full_orig.m4a", ["-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart"])
    write_audio_from_pcm(lowf, AUDIO_DIR / "full_lowf.m4a", ["-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart"])

    # Verify M4A relative lag = 0
    m4a_o = load_pcm_stereo(AUDIO_DIR / "full_orig.m4a", SR)[SR * 30 : SR * 35].mean(axis=1)
    m4a_l = load_pcm_stereo(AUDIO_DIR / "full_lowf.m4a", SR)[SR * 30 : SR * 35].mean(axis=1)
    nfft = 1 << int(np.ceil(np.log2(len(m4a_o) * 2)))
    cc = np.fft.irfft(np.fft.rfft(m4a_o, nfft) * np.conj(np.fft.rfft(m4a_l, nfft)))
    cc = np.roll(cc, nfft // 2)
    m4a_lag = int(np.argmax(cc) - nfft // 2)
    print(f"Verified M4A relative lag: {m4a_lag} samples")

    # Export 5 aligned lossless FLAC slices
    print("Exporting 5 aligned lossless FLAC slices...")
    for s in SLICES:
        i1 = int(s["start"] * SR)
        i2 = min(int(s["end"] * SR), n)
        seg_o = apply_edge_fade(orig[i1:i2], fade_in=(s["start"] > 0), fade_out=(s["end"] < duration - 1))
        seg_l = apply_edge_fade(lowf[i1:i2], fade_in=(s["start"] > 0), fade_out=(s["end"] < duration - 1))
        write_audio_from_pcm(seg_o, SLICE_DIR / f"{s['id']}_orig.flac", ["-c:a", "flac", "-compression_level", "8"])
        write_audio_from_pcm(seg_l, SLICE_DIR / f"{s['id']}_lowf.flac", ["-c:a", "flac", "-compression_level", "8"])

    # Global stats
    def track_stats(x, raw_peak):
        rms = float(np.sqrt(np.mean(x ** 2)))
        mid = (x[:, 0] + x[:, 1]) / 2.0
        side = (x[:, 0] - x[:, 1]) / 2.0
        side_mid = float(np.sqrt(np.mean(side ** 2)) / (np.sqrt(np.mean(mid ** 2)) + 1e-12))
        # 1s RMS series
        sec = len(x) // SR
        rms_1s = np.array([db(float(np.sqrt(np.mean(x[i * SR : (i + 1) * SR] ** 2)))) for i in range(sec)])
        valid = rms_1s > -45.0
        p05, p10, p50, p90, p95 = [float(np.percentile(rms_1s[valid], q)) for q in (5, 10, 50, 90, 95)]
        return {
            "rmsDb": round(db(rms), 2),
            "peakDb": round(db(raw_peak), 2),
            "crestDb": round(db(raw_peak) - db(rms), 2),
            "sideMidRatio": round(side_mid, 3),
            "lraP90P10Db": round(p90 - p10, 2),
            "lraP95P05Db": round(p95 - p05, 2),
            "rms1sMinDb": round(float(np.min(rms_1s[valid])), 2),
            "rms1sP10Db": round(p10, 2),
            "rms1sMedianDb": round(p50, 2),
            "rms1sP90Db": round(p90, 2),
            "rms1sMaxDb": round(float(np.max(rms_1s[valid])), 2),
        }

    global_orig = track_stats(orig, orig_raw_peak)
    global_lowf = track_stats(lowf, lowf_raw_peak)

    # Coherence & linear phase check on chorus (80-90s)
    seg_co = orig[80 * SR : 90 * SR].mean(axis=1)
    seg_cl = lowf[80 * SR : 90 * SR].mean(axis=1)
    win_c = np.hanning(4096)
    f_c = np.fft.rfftfreq(4096, 1.0 / SR)
    Pxy = np.zeros(len(f_c), dtype=np.complex128)
    Pxx = np.zeros(len(f_c), dtype=np.float64)
    Pyy = np.zeros(len(f_c), dtype=np.float64)
    for i in range(0, len(seg_co) - 4096, 2048):
        X = np.fft.rfft(seg_co[i : i + 4096] * win_c)
        Y = np.fft.rfft(seg_cl[i : i + 4096] * win_c)
        Pxy += X * np.conj(Y)
        Pxx += np.abs(X) ** 2
        Pyy += np.abs(Y) ** 2
    coh_arr = (np.abs(Pxy) ** 2) / (Pxx * Pyy + 1e-20)
    phase_arr = np.angle(Pxy, deg=True)
    coherence_points = []
    for f_target in [63, 125, 250, 500, 1000, 2000, 4000, 8000, 12000]:
        idx = int(np.argmin(np.abs(f_c - f_target)))
        coherence_points.append({
            "freq": f_target,
            "coherence": round(float(coh_arr[idx]), 4),
            "phaseDeg": round(float(phase_arr[idx]), 2),
        })

    # Full-track 1-second timeline (230 points)
    sec_total = n // SR
    win_t = np.hanning(4096)
    f_t = np.fft.rfftfreq(4096, 1.0 / SR)
    b_sub = (f_t >= 20) & (f_t < 125)
    b_lm = (f_t >= 125) & (f_t < 630)
    b_mid = (f_t >= 630) & (f_t < 2000)
    b_hi = (f_t >= 2000) & (f_t < 10000)

    timeline_1s = []
    for t in range(sec_total):
        so = orig[t * SR : (t + 1) * SR].mean(axis=1)
        sl = lowf[t * SR : (t + 1) * SR].mean(axis=1)
        ro = db(float(np.sqrt(np.mean(so ** 2))), -55.0)
        rl = db(float(np.sqrt(np.mean(sl ** 2))), -55.0)
        # band power avg over 1s
        po = np.mean([np.abs(np.fft.rfft(so[k : k + 4096] * win_t)) ** 2 for k in range(0, len(so) - 4096, 2048)], axis=0)
        pl = np.mean([np.abs(np.fft.rfft(sl[k : k + 4096] * win_t)) ** 2 for k in range(0, len(sl) - 4096, 2048)], axis=0)
        def bd(m):
            return round(float(np.clip(10.0 * np.log10((pl[m].sum() + 1e-20) / (po[m].sum() + 1e-20)), -12.0, 24.0)), 2)
        timeline_1s.append({
            "t": t,
            "origDb": round(ro, 2),
            "lowfDb": round(rl, 2),
            "diffDb": round(rl - ro, 2),
            "dSub": bd(b_sub),
            "dLowMid": bd(b_lm),
            "dMid": bd(b_mid),
            "dHigh": bd(b_hi),
        })

    # Empirical WDRC Input-Output Transfer Curve (0.5s frames)
    half_sr = SR // 2
    n_half = n // half_sr
    wdrc_points = []
    for k in range(n_half):
        t_sec = round(k * 0.5, 1)
        so = orig[k * half_sr : (k + 1) * half_sr].mean(axis=1)
        sl = lowf[k * half_sr : (k + 1) * half_sr].mean(axis=1)
        ro = db(float(np.sqrt(np.mean(so ** 2))), -55.0)
        rl = db(float(np.sqrt(np.mean(sl ** 2))), -55.0)
        if ro > -42.0 and rl > -35.0:
            if t_sec < 15:
                sec_tag = "intro"
            elif t_sec >= 210:
                sec_tag = "outro"
            elif (60 <= t_sec < 90) or (120 <= t_sec < 150) or (165 <= t_sec < 210):
                sec_tag = "chorus"
            elif 150 <= t_sec < 165:
                sec_tag = "bridge"
            else:
                sec_tag = "verse"
            wdrc_points.append({
                "t": t_sec,
                "origDb": round(ro, 2),
                "lowfDb": round(rl, 2),
                "section": sec_tag,
            })

    # Binned median curve for WDRC
    orig_vals = np.array([p["origDb"] for p in wdrc_points])
    lowf_vals = np.array([p["lowfDb"] for p in wdrc_points])
    wdrc_curve = []
    for center in range(-36, -6, 2):
        mask = (orig_vals >= center - 1.5) & (orig_vals < center + 1.5)
        if np.sum(mask) >= 3:
            wdrc_curve.append({
                "inDb": center,
                "outMedianDb": round(float(np.median(lowf_vals[mask])), 2),
                "outP25Db": round(float(np.percentile(lowf_vals[mask], 25)), 2),
                "outP75Db": round(float(np.percentile(lowf_vals[mask], 75)), 2),
                "count": int(np.sum(mask)),
            })

    # Loudness distribution histogram (-36 to -6 dBFS, step 1.5 dB)
    hist_edges = np.arange(-36.0, -5.9, 1.5)
    h_o, _ = np.histogram(orig_vals, bins=hist_edges)
    h_l, _ = np.histogram(lowf_vals, bins=hist_edges)
    loudness_histogram = []
    for i in range(len(h_o)):
        loudness_histogram.append({
            "binStart": round(float(hist_edges[i]), 1),
            "binEnd": round(float(hist_edges[i + 1]), 1),
            "binCenter": round(float((hist_edges[i] + hist_edges[i + 1]) / 2), 2),
            "origPct": round(float(h_o[i]) / max(len(orig_vals), 1) * 100, 2),
            "lowfPct": round(float(h_l[i]) / max(len(lowf_vals), 1) * 100, 2),
        })

    # Full-track 1/3 octave comparison
    print("Computing full-track & per-slice spectral profiles and spectrograms...")
    full_third_octave = third_octave_comparison(orig.mean(axis=1), lowf.mean(axis=1))

    # Full-track waveform
    full_waveform_orig = compute_waveform_bins(orig, 460)
    full_waveform_lowf = compute_waveform_bins(lowf, 460)

    # Detailed slice packages
    slices_out = []
    for s in SLICES:
        i1 = int(s["start"] * SR)
        i2 = min(int(s["end"] * SR), n)
        seg_o = orig[i1:i2]
        seg_l = lowf[i1:i2]
        mo = seg_o.mean(axis=1)
        ml = seg_l.mean(axis=1)

        # 1s rms inside slice
        dur = (i2 - i1) / SR
        s_sec = int(dur)
        r_o_list = [db(float(np.sqrt(np.mean(mo[k * SR : (k + 1) * SR] ** 2))), -55.0) for k in range(s_sec)]
        r_l_list = [db(float(np.sqrt(np.mean(ml[k * SR : (k + 1) * SR] ** 2))), -55.0) for k in range(s_sec)]
        diffs = [rl - ro for ro, rl in zip(r_o_list, r_l_list)]

        # 4-band diff for slice
        fr, po = avg_psd(mo, 8192, 4096)
        _, pl = avg_psd(ml, 8192, 4096)
        def band_d(f1, f2):
            m = (fr >= f1) & (fr < f2)
            return round(float(10.0 * np.log10((pl[m].sum() + 1e-20) / (po[m].sum() + 1e-20))), 2)

        slices_out.append({
            "id": s["id"],
            "label": s["label"],
            "title": s["title"],
            "subtitle": s["subtitle"],
            "start": s["start"],
            "end": s["end"],
            "duration": round(dur, 2),
            "focus": s["focus"],
            "description": s["description"],
            "origUrl": f"/audio/slices/{s['id']}_orig.flac",
            "lowfUrl": f"/audio/slices/{s['id']}_lowf.flac",
            "metrics": {
                "origRmsDb": round(db(float(np.sqrt(np.mean(mo ** 2)))), 2),
                "lowfRmsDb": round(db(float(np.sqrt(np.mean(ml ** 2)))), 2),
                "rmsDiffDb": round(db(float(np.sqrt(np.mean(ml ** 2)))) - db(float(np.sqrt(np.mean(mo ** 2)))), 2),
                "origSwingDb": round(max(r_o_list) - min(r_o_list), 2),
                "lowfSwingDb": round(max(r_l_list) - min(r_l_list), 2),
                "maxBoostDb": round(max(diffs), 2),
                "minDiffDb": round(min(diffs), 2),
                "dSub": band_d(20, 125),
                "dLowMid": band_d(125, 630),
                "dMid": band_d(630, 2000),
                "dHigh": band_d(2000, 10000),
                "correlation": round(float(np.corrcoef(mo, ml)[0, 1]), 4),
            },
            "thirdOctave": third_octave_comparison(mo, ml),
            "waveformOrig": compute_waveform_bins(seg_o, 320),
            "waveformLowf": compute_waveform_bins(seg_l, 320),
            "spectrogram": compute_spectrogram_pair(mo, ml, cols=110, rows=56),
        })

    # Musical sections for full-track navigation
    sections = [
        {"id": "intro", "name": "静谧前奏", "start": 0, "end": 15},
        {"id": "verse1", "name": "主歌一", "start": 15, "end": 45},
        {"id": "prechorus1", "name": "导歌落差", "start": 45, "end": 58},
        {"id": "chorus1", "name": "副歌一", "start": 58, "end": 90},
        {"id": "verse2", "name": "主歌二", "start": 90, "end": 120},
        {"id": "chorus2", "name": "副歌二", "start": 120, "end": 150},
        {"id": "bridge", "name": "静谧桥段", "start": 150, "end": 165},
        {"id": "final_chorus", "name": "终章高潮", "start": 165, "end": 210},
        {"id": "outro", "name": "渐弱尾声", "start": 210, "end": 230},
    ]

    result = {
        "meta": {
            "songTitle": "希望有羽毛和翅膀",
            "englishTitle": "Hope Is the Thing With Feathers",
            "artist": "知更鸟 · HOYO-MiX · Chevy",
            "durationSec": round(duration, 2),
            "sampleRate": SR,
            "origFormat": "48 kHz / 24-bit Stereo FLAC",
            "lowfFormat": "44.1 kHz / 16-bit Stereo FLAC",
            "fullOrigUrl": "/audio/full_orig.m4a",
            "fullLowfUrl": "/audio/full_lowf.m4a",
            "coverOrigUrl": "/images/cover-original.jpg",
            "coverLowfUrl": "/images/cover-lowfreq.jpg",
            "alignmentLagSamples": LAG_SAMPLES,
            "alignmentLagMs": round(LAG_SAMPLES / SR * 1000, 2),
            "overallCorrelation": round(overall_corr, 4),
        },
        "globalStats": {
            "orig": global_orig,
            "lowf": global_lowf,
        },
        "coherence": coherence_points,
        "sections": sections,
        "timeline1s": timeline_1s,
        "wdrc": {
            "points": wdrc_points,
            "curve": wdrc_curve,
        },
        "loudnessHistogram": loudness_histogram,
        "fullThirdOctave": full_third_octave,
        "fullWaveform": {
            "orig": full_waveform_orig,
            "lowf": full_waveform_lowf,
        },
        "slices": slices_out,
    }

    DATA_OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(DATA_OUT, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, separators=(",", ":"))

    size_kb = DATA_OUT.stat().st_size / 1024
    print(f"Wrote {DATA_OUT} ({size_kb:.1f} KB)")
    print("Global orig:", global_orig)
    print("Global lowf:", global_lowf)
    for s in slices_out:
        print(f"Slice {s['id']:13s}:", s["metrics"])


if __name__ == "__main__":
    main()
