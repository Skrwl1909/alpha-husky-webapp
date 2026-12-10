"""Measure the bottom of the actual decoded support paw, not just joint data."""
from pathlib import Path
from PIL import Image
import numpy as np

ATLAS = Path(__file__).resolve().parents[2] / 'images/pet_arena/motion-v2'
PADS = {'husky_alpha': (140.625, 169.875), 'icywolf_alpha': (127, 164)}
X, Y = np.meshgrid(np.arange(192), np.arange(192))

for species, (px, py) in PADS.items():
    with Image.open(ATLAS / f'{species}-7.webp') as file:
        assert file.size == (1920, 1152)
        alpha = np.asarray(file.getchannel('A'))
    for kind, row, root in [('attack', 1, -4), ('dodge', 3, 2)]:
        contact = []
        for frame in (8, 9):
            a = alpha[row*192:(row+1)*192, frame*192:(frame+1)*192]
            silhouette = (abs(X-px) < 14) & (Y >= py-3) & (a > 128)
            assert np.count_nonzero(silhouette) > 20, (species, kind, frame)
            contact.append((X[silhouette].mean() + (root if frame == 8 else 0),
                            Y[silhouette].max()))
        drift = abs(contact[1][0] - contact[0][0])
        assert drift <= 0.25 and contact[1][1] == contact[0][1], (species, kind, contact)
        print(f'{species} {kind}: replant drift {drift:.3f} px horizontal / 0 vertical')
