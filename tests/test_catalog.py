import json, tempfile, shutil, unittest
from pathlib import Path
from scripts.catalog import build
ROOT=Path(__file__).resolve().parents[1]
class CatalogTests(unittest.TestCase):
 def setUp(self):
  t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.root=Path(t.name);shutil.copytree(ROOT,self.root,dirs_exist_ok=True);self.data=json.loads((self.root/'catalog.json').read_text())
 def save(self): (self.root/'catalog.json').write_text(json.dumps(self.data))
 def reject(self,**kw):
  self.data['issues'][2].update(kw);self.save()
  with self.assertRaises(ValueError):build(self.root)
 def test_valid(self):self.assertEqual(build(self.root),self.data)
 def test_invalid_status(self):self.reject(status='Чернетка')
 def test_external_url(self):self.reject(url='https://example.org/')
 def test_cover_traversal(self):self.reject(cover='../cover.svg')
 def test_reversed_dates(self):self.reject(start='2099-01-01')
 def test_private_field(self):self.reject(drive='private')
 def test_duplicate(self):self.reject(url=self.data['issues'][1]['url'])
 def test_missing(self):
  self.data['issues'].pop();self.save()
  with self.assertRaises(ValueError):build(self.root)
 def test_old_metadata_not_authoritative(self):
  p=self.root/'2026/12-inozemni-movy/issue.json';p.write_text('{}');self.assertEqual(build(self.root),self.data)
 def test_encoded_traversal(self):self.reject(url='https://sites.google.com/school30.ukr.education/visnyk-gymnasium-30/%2e%2e')
