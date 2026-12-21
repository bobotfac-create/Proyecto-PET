import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / 'pipeline' / 'pipeline.py'


class PipelineTest(unittest.TestCase):
    def run_pipeline(self, *args):
        return subprocess.run([sys.executable, str(SCRIPT), *map(str, args)], cwd=ROOT,
                              capture_output=True, text=True)

    def test_roundtrip_and_invalid_input(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            reference, result = root / 'referencia', root / 'resultado'
            prepared = self.run_pipeline('preparar', reference)
            self.assertEqual(prepared.returncode, 0, prepared.stderr)
            self.assertIn('Unión superman → cola: 0 píxeles diferentes', prepared.stdout)
            self.assertTrue((reference / 'poses' / 'superman-final.png').is_file())
            self.assertTrue((reference / 'cola-vista.gif').is_file())
            built = self.run_pipeline('empaquetar', result, '--paquete', reference / 'paquete.json')
            self.assertEqual(built.returncode, 0, built.stderr)
            for name in ('caminar', 'superman', 'cola'):
                with Image.open(reference / f'{name}.png') as original, Image.open(result / f'{name}.png') as copied:
                    self.assertEqual(original.convert('RGBA').tobytes(), copied.convert('RGBA').tobytes())
            with Image.open(result / 'poses' / 'superman-final.png') as final, Image.open(result / 'poses' / 'cola-inicio.png') as start:
                self.assertEqual(final.tobytes(), start.tobytes())
            self.assertNotEqual(self.run_pipeline('preparar', reference).returncode, 0)
            manifest = reference / 'paquete.json'
            data = json.loads(manifest.read_text())
            data['animaciones']['cola']['duraciones_ms'].pop()
            manifest.write_text(json.dumps(data))
            invalid = root / 'invalid'
            self.assertNotEqual(self.run_pipeline('empaquetar', invalid, '--paquete', manifest).returncode, 0)
            self.assertFalse(invalid.exists())

    def test_parca_genera_clips_separados_y_empalmados(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'parca'
            built = self.run_pipeline('generar-parca', output)
            self.assertEqual(built.returncode, 0, built.stderr)
            for left, right in (('caminar', 'superman'), ('superman', 'cola')):
                self.assertIn(f'Unión {left} → {right}: 0 píxeles diferentes', built.stdout)
            clips = json.loads((output / 'paquete.json').read_text())['animaciones']
            for name, count, loop in (('caminar', 12, True), ('superman', 8, False),
                                      ('cola', 12, True), ('dormir', 4, True),
                                      ('sentado', 9, True), ('estirar', 39, False)):
                clip = clips[name]
                self.assertEqual(clip['cuadros'], count)
                with Image.open(output / f'{name}-vista.gif') as gif:
                    self.assertEqual(gif.info.get('loop'), 0 if loop else None)
                    self.assertEqual(gif.n_frames, count)
                with Image.open(output / f'{name}.png') as sheet:
                    self.assertEqual(sheet.size, (clip['ancho'] * count, clip['alto']))
                    self.assertIn((48, 70, 172, 255), sheet.getdata())  # Azul de la parca del maestro.
                    if name in ('dormir', 'sentado', 'estirar'):
                        w, h = clip['ancho'], clip['alto']
                        frames = [sheet.crop((i * w, 0, (i + 1) * w, h)) for i in range(count)]
                        if name == 'dormir':
                            self.assertTrue(all(f.getbbox()[3] - 1 == clip['suelo_y'] for f in frames))
                        else:
                            with Image.open(ROOT / 'public' / 'assets' / f'{name}.png') as base:
                                self.assertEqual([f.getbbox()[3] for f in frames],
                                                 [base.crop((i * w, 0, (i + 1) * w, h)).getbbox()[3] for i in range(count)])
                        self.assertNotEqual(frames[0].tobytes(), frames[2].tobytes())
                        if name != 'dormir':
                            self.assertTrue(all(any(b > r + 24 for r, _, b, a in f.getdata() if a) for f in frames))
            repacked = Path(directory) / 'reempacado'
            built = self.run_pipeline('empaquetar', repacked, '--paquete', output / 'paquete.json')
            self.assertEqual(built.returncode, 0, built.stderr)
            with Image.open(output / 'dormir.png') as original, Image.open(repacked / 'dormir.png') as copied:
                self.assertEqual(original.tobytes(), copied.tobytes())


if __name__ == '__main__':
    unittest.main()
