"""Run with Python + SciPy. Extract support vertices in micrometres from the rendered parts."""
import json
import subprocess
from pathlib import Path
from scipy.spatial import ConvexHull

root = Path(__file__).resolve().parents[1]
data = json.loads(subprocess.check_output(['node', 'tools/floor-mesh.mjs', '--export'], cwd=root))
with (root / 'dist' / 'floor-points.mjs').open('w') as f:
    f.write('// Generated from geometry.mjs by tools/build-floor.py. Local xyz, micrometres.\nexport const points={\n')
    for name, vertices in data.items():
        xyz = [c for i in ConvexHull(vertices).vertices for c in vertices[i]]
        f.write(json.dumps(name)+':'+json.dumps(xyz, separators=(',', ':'))+',\n')
    f.write('}\n')
