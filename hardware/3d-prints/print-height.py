#!/usr/bin/env python3
"""Check a part lies flat in its print orientation: print-height.py part.stl [max_z]
Without max_z the part's height (z) must be its thinnest bounding-box side; with max_z (a part
that prints on its side or box up on purpose) it must be at most that. Exit code 1 if not."""
import struct, sys
data = open(sys.argv[1], 'rb').read()
if data[:5] == b'solid' and b'facet' in data[:300]:
    vs = [[float(c) for c in l.split()[1:4]] for l in data.decode().splitlines() if l.strip().startswith('vertex')]
else:
    n = struct.unpack('<I', data[80:84])[0]
    vs = [struct.unpack('<3f', data[84 + i * 50 + 12 + k * 12: 84 + i * 50 + 24 + k * 12]) for i in range(n) for k in range(3)]
ext = [max(v[i] for v in vs) - min(v[i] for v in vs) for i in range(3)]
limit = float(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2] else min(ext)
ok = ext[2] <= limit + 0.01
print(f"{'' if ok else 'NOT FLAT: '}{ext[0]:.1f} x {ext[1]:.1f} x {ext[2]:.1f} mm (z <= {limit:.1f})")
sys.exit(0 if ok else 1)
