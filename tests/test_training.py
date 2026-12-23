"""Numerical, partition and label checks for the packaged model."""
import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'pipeline'))
import train as m
import numpy as np
class TrainingTest(unittest.TestCase):
    def test_partition(self):
        games,rows=m.get_data()
        self.assertEqual(len(games),7)
        self.assertEqual(len(set((r['match'],r['id']) for r in rows)),len(rows))
        self.assertEqual(len([r for r in rows if r['match']==m.TEST]),769)
        self.assertEqual(len([r for r in rows if r['match']==m.VAL and r['outcome']]),577)
        self.assertEqual(len([r for r in rows if r['match'] not in (m.TEST,m.VAL) and r['outcome']]),2013)
        a=np.array([r['input'] for r in rows])
        self.assertEqual(a.shape,(3982,2,22,2))
        self.assertTrue(all(0<=r['outcome']<=10 for r in rows))
        self.assertTrue(all(np.isfinite(v).all() for v in m.features(a/10)))
    def test_gradients(self):
        _,data=m.get_data()
        rng=np.random.default_rng(42)
        xy=np.array([r['input'] for r in data if r['match'] not in (m.VAL,m.TEST)][:4])/10
        x,e,g,c=m.features(xy)
        y=np.array([0,2,3,7])
        w=[rng.normal(size=shape)*.2 for shape in [(6,6),(6,),(26,24),(24,),(24,1)]]
        grad=m.gradients(w,x,e,g,y)
        def loss():return m.nll(m.soft(m.predict(w,x,e,g)[0]),y)
        eps=1e-5
        for array,deriv in zip(w,grad):
            for i in [0,array.size//2,array.size-1]:
                old=array.flat[i]
                array.flat[i]=old+eps;plus=loss()
                array.flat[i]=old-eps;minus=loss()
                array.flat[i]=old
                self.assertAlmostEqual((plus-minus)/(2*eps),deriv.flat[i],places=7)
    def test_receivers_equivariant(self):
        _,data=m.get_data()
        xy=np.array([data[0]['input']])/10
        rev=xy.copy();rev[:,:,1:11]=xy[:,:,10:0:-1]
        a=m.features(xy);b=m.features(rev)
        for i in range(3):np.testing.assert_allclose(a[i][:,::-1],b[i])
        np.testing.assert_allclose(a[3],b[3])
    def test_model_improves_baselines(self):
        import json
        report=json.loads((m.ROOT/'results/metrics.json').read_text())
        self.assertGreater(report['receiver']['top1'],report['nearest']['top1'])
        self.assertLess(report['completion']['brier'],report['completion']['base_brier'])
