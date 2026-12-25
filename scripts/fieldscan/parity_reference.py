"""Field Scan rust checker: the Python reference for browser parity.

Developer tool only (scripts/fieldscan/checker-parity.mjs runs it). Needs
onnxruntime, numpy and Pillow in a virtual environment outside the
repository; run it with `python -I`. For each image it does exactly what the
model contract says (docs/fieldscan-release.md section 4):

    PIL ImageOps.exif_transpose(img).convert("RGB")
        .resize((160, 160), Image.Resampling.BILINEAR)
    -> planar CHW float32 / 255 -> onnxruntime CPU -> corrosion_score

and prints one JSON object: {"versions": {...}, "results": {name: {...}}}.
Nothing is written to disk.
"""

import argparse
import base64
import json
import os
import sys

import numpy as np
import onnxruntime as ort
import PIL
from PIL import Image, ImageOps

SIDE = 160


def chw_bytes(path):
    with Image.open(path) as img:
        upright = ImageOps.exif_transpose(img).convert("RGB")
        small = upright.resize((SIDE, SIDE), Image.Resampling.BILINEAR)
        hwc = np.asarray(small, dtype=np.uint8)
    return np.ascontiguousarray(hwc.transpose(2, 0, 1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("images", nargs="+")
    a = ap.parse_args()
    session = ort.InferenceSession(a.model, providers=["CPUExecutionProvider"])
    results = {}
    for path in a.images:
        name = os.path.basename(path)
        try:
            chw = chw_bytes(path)
        except Exception as e:  # noqa: BLE001 - report, never guess
            results[name] = {"error": type(e).__name__}
            continue
        x = (chw.astype(np.float32) / 255.0)[None, ...]
        score = float(session.run(["corrosion_score"], {"image": x})[0].reshape(-1)[0])
        results[name] = {"score": score, "chw": base64.b64encode(chw.tobytes()).decode("ascii")}
    json.dump(
        {
            "versions": {"python": sys.version.split()[0], "onnxruntime": ort.__version__, "numpy": np.__version__, "pillow": PIL.__version__},
            "results": results,
        },
        sys.stdout,
    )


if __name__ == "__main__":
    main()
