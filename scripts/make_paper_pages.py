"""Draw the sheets of the paper pile on the home page: a first page and one figure per paper.

Run: uv run --with pillow python scripts/make_paper_pages.py   (needs pdftoppm from poppler)
The papers shown are listed in src/components/PaperPile.astro.
"""
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PDFS = ROOT / 'public/files/papers/journal'
OUT = ROOT / 'public/assets/images/publications'
DPI = 300

# PDF name: page of the figure, and its box on that page in points (left, top, right, bottom)
FIGURES = {
    'yildiz2019maximization': (7, (322, 185, 567, 299)),
    'asci2025enhancing': (6, (214, 228, 470, 374)),
    'akbas2019neural': (19, (84, 298, 192.2, 427)),
}
# A4 manuscripts: page of the title, and the box of its text; the others show page 1 as it is
FRONTS = {
    'asci2025enhancing': (1, (30, 78, 565, 767)),
    'akbas2019neural': (2, (65, 45, 425, 655)),
}


def render(pdf, page, folder):
    """Return one PDF page as a picture."""
    stem = Path(folder) / f'{pdf.stem}-{page}'
    subprocess.run(['pdftoppm', '-f', str(page), '-l', str(page), '-r', str(DPI),
                    '-singlefile', '-png', str(pdf), str(stem)], check=True)
    return Image.open(f'{stem}.png').convert('RGB')


def cut(image, box):
    """Cut a box given in points out of a page."""
    return image.crop([round(v * DPI / 72) for v in box])


def letter(image, margin=0.065):
    """Lay the text of a page on a white sheet of letter format."""
    height = round(image.height * (1 + 2 * margin))
    sheet = Image.new('RGB', (round(height * 8.5 / 11), height), 'white')
    sheet.paste(image, ((sheet.width - image.width) // 2, (height - image.height) // 2))
    return sheet


def save(image, width, path):
    """Scale to the given width and store as WebP."""
    size = (width, round(image.height * width / image.width))
    image.resize(size, Image.LANCZOS).save(path, quality=76, method=6)
    print(path.name, size, path.stat().st_size // 1024, 'KB')


OUT.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    for name, (page, box) in FIGURES.items():
        pdf = PDFS / f'{name}.pdf'
        front, text = FRONTS.get(name, (1, None))
        first = render(pdf, front, tmp)
        save(letter(cut(first, text)) if text else first, 880, OUT / f'{name}-page.webp')
        crop = cut(render(pdf, page, tmp), box)
        # A white margin turns the figure into a sheet of its own
        sheet = Image.new('RGB', (crop.width + 60, crop.height + 60), 'white')
        sheet.paste(crop, (30, 30))
        save(sheet, 600, OUT / f'{name}-figure.webp')
