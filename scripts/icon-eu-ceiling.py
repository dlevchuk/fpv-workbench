#!/usr/bin/env python3
"""Build a compact static cloud-ceiling feed from public DWD ICON-EU GRIB2."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
import json
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

import eccodes as ec
import numpy as np
from scipy.spatial import cKDTree

ORIGIN = "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p"
# Ukraine and surrounding area, 0.1 degrees, south to north then west to east.
SOUTH, WEST, ROWS, COLS, STEP = 44, 22, 91, 191, 0.1
MISSING = -1


def read_grib(path, parameter, run, lead):
    with path.open("rb") as stream:
        handle = ec.codes_grib_new_from_file(stream)
        if handle is None:
            raise ValueError("No GRIB message")
        try:
            get = lambda key: ec.codes_get(handle, key)
            expected = {"CLAT": "Degree N", "CLON": "Degree E", "HSURF": "m", "CEILING": "m"}
            if (get("gridType") != "unstructured_grid" or get("units") != expected[parameter]
                    or get("dataDate") != int(run.strftime("%Y%m%d"))
                    or get("dataTime") != int(run.strftime("%H%M"))
                    or int(str(get("endStep")).removesuffix("m")) != lead):
                raise ValueError("Unexpected DWD grid, unit or forecast time")
            v = ec.codes_get_values(handle)
            if get("bitmapPresent"):
                v[v == get("missingValue")] = np.nan
            return get("uuidOfHGrid"), v
        finally:
            ec.codes_release(handle)


def xyz(lat, lon):
    lat, lon = np.radians(lat), np.radians(lon)
    return np.column_stack((np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)))


def to_agl(ceiling, terrain, valid):
    agl = ceiling - terrain
    # ICON's no-ceiling value is terrain plus 16000 m (or model-top height).
    # Fail closed on ambiguous zero/negative values; never invent a surface layer.
    ok = valid & np.isfinite(agl) & (ceiling > 0) & (agl >= 0) & (agl < 15990)
    return np.where(ok, np.rint(agl), MISSING).astype(np.int32)


def build(directory, run, hours):
    grid, lat = read_grib(directory / "CLAT-0.grib2", "CLAT", run, 0)
    lon_grid, lon = read_grib(directory / "CLON-0.grib2", "CLON", run, 0)
    terrain_grid, terrain = read_grib(directory / "HSURF-0.grib2", "HSURF", run, 0)
    if not grid or not (grid == lon_grid == terrain_grid and lat.shape == lon.shape == terrain.shape):
        raise ValueError("DWD coordinate and terrain grids differ")
    y, x = np.meshgrid(SOUTH + STEP * np.arange(ROWS), WEST + STEP * np.arange(COLS), indexing="ij")
    distances, idx = cKDTree(xyz(lat, lon)).query(xyz(y.ravel(), x.ravel()))
    valid = distances <= 0.002  # About 13 km; never extrapolate outside coverage.
    frames = []
    for hour in hours:
        other_grid, h = read_grib(directory / f"CEILING-{hour}.grib2", "CEILING", run, hour)
        if other_grid != grid or h.shape != lat.shape:
            raise ValueError("DWD ceiling grid differs from terrain")
        frames.append([int(run.timestamp() + 3600 * hour), to_agl(h[idx], terrain[idx], valid).tolist()])
    return {"version": 1, "run": int(run.timestamp()), "grid": [SOUTH, WEST, STEP, ROWS, COLS], "frames": frames}


def download(run, directory, hours):
    def fetch(task):
        parameter, hour = task
        cycle = quote(run.strftime("%Y-%m-%dT%H:00"), safe="")
        url = f"{ORIGIN}/{parameter}/r/{cycle}/s/PT{hour:03d}H00M.grib2"
        with urlopen(url, timeout=20) as response:
            raw = response.read(5_000_001)
        if len(raw) > 5_000_000 or not raw.startswith(b"GRIB") or not raw.endswith(b"7777"):
            raise ValueError("Invalid or oversized DWD GRIB")
        (directory / f"{parameter}-{hour}.grib2").write_bytes(raw)

    jobs = [(p, 0) for p in ("CLAT", "CLON", "HSURF")] + [("CEILING", h) for h in hours]
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(fetch, jobs))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", required=True, type=datetime.fromisoformat, help="ICON cycle ISO timestamp, UTC")
    parser.add_argument("--work", required=True, type=Path, help="Cache directory for this run only")
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--local", action="store_true", help="Use existing GRIB2 files instead of downloading")
    parser.add_argument("--hours", type=int, nargs="+", default=list(range(55)))
    args = parser.parse_args()
    if (args.run.utcoffset() != timedelta(0) or args.run.hour % 3
            or args.run.minute or args.run.second or args.run.microsecond):
        parser.error("Pass a 3-hour ICON model cycle in UTC")
    if args.hours != sorted(set(args.hours)) or not 0 <= args.hours[0] <= args.hours[-1] <= 78:
        parser.error("Forecast hours must be unique, sorted and in the range 0–78")
    args.work.mkdir(parents=True, exist_ok=True)
    if not args.local:
        download(args.run, args.work, args.hours)
    feed = build(args.work, args.run, args.hours)
    tmp = args.output.with_suffix(".tmp")
    tmp.write_text(json.dumps(feed, separators=(",", ":")), encoding="utf-8")
    tmp.replace(args.output)


if __name__ == "__main__":
    main()
