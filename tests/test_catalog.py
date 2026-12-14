import copy
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from scripts.catalog import build

ROOT = Path(__file__).resolve().parents[1]

class CatalogTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        shutil.copy(ROOT / 'catalog.json', self.root)
        shutil.copytree(ROOT / '2026', self.root / '2026')
        for p in ROOT.glob('*.svg'):
            shutil.copy(p, self.root)
        self.meta = next(self.root.glob('2026/*/issue.json'))
    def change(self, **kw):
        data = json.loads(self.meta.read_text(encoding='utf-8'))
        data.update(kw)
        self.meta.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    def test_valid(self):
        self.assertEqual(build(self.root), json.loads((self.root / 'catalog.json').read_text(encoding='utf-8')))
    def test_invalid_status(self):
        self.change(status='invalid')
        with self.assertRaises(ValueError): build(self.root)
    def test_external_url(self):
        self.change(url='https://example.org/')
        with self.assertRaises(ValueError): build(self.root)
    def test_cover_traversal(self):
        self.change(cover='../cover.svg')
        with self.assertRaises(ValueError): build(self.root)
    def test_reversed_dates(self):
        self.change(start='2099-01-01')
        with self.assertRaises(ValueError): build(self.root)
