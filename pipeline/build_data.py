"""Recreate compact examples and anonymous pitch sequences from raw XML."""
from extract import *
from concurrent.futures import ProcessPoolExecutor
from itertools import repeat
if __name__=='__main__':
    raw=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'raw'
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(one,repeat(raw),[f.name.split('.')[0] for f in sorted(raw.glob('*.info.xml'))]))
    compact(raw)
