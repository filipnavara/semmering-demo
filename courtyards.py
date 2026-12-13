"""Find enclosed yards in the surveyed city tiles for the miniature gardens."""
import gzip
import json
import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

world = json.load(gzip.open("public/world.bin"))
route = np.array(world["north"] + world["route"])[:, [0,2]]
rail = cKDTree(route)
yards = []
with gzip.open("public/city.bin") as data:
    for x, y, n in world["chunks"]:
        triangles = np.frombuffer(data.read(21*n), "<i2", count=9*n)
        if rail.query([x,-y])[0] > 750:
            continue
        coords = triangles.reshape(n,3,3)[:,:,[0,2]] * [0.01,-0.01] + [x,-y]
        faces = sh.polygons(coords)
        footprint = sh.union_all(faces[sh.area(faces) > .05], grid_size=.1)
        for block in sh.get_parts(footprint.buffer(.42, quad_segs=1)):
            for ring in block.interiors:
                yard = sh.Polygon(ring)
                if not 75 < yard.area < 2100:
                    continue
                centre = sh.maximum_inscribed_circle(yard,tolerance=.3)
                a,b = centre.coords[0]
                if centre.length < 4 or rail.query([a,b])[0] > 480:
                    continue
                if footprint.distance(sh.Point(a,b)) > 4:
                    yards.append([round(a,1),round(b,1),round(min(centre.length,8),1)])
print(len(yards))
with open("courtyards.json","w") as out:
    json.dump(yards,out,separators=(",",":"))
