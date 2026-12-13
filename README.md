# Olíčkův svět

Hry do prohlížeče pro iPad. Běží na www.blocx.cz.

- `index.html` – rozcestník: výběr hry
- `svet/` – **Olíčkův svět**: budovatelská hra (silnice, domy, továrny, náklaďáky)
- `letiste/` – **Olíčkovo letiště**: 3D hra o letišti (letadla, vrtulníky, dráhy, haly, cestující)
  - `letiste/game.js` – celá hra
  - `letiste/three.js` – přibalená knihovna Three.js 0.187 (licence MIT), aby hra nic nestahovala odjinud
- `manifest.webmanifest` + `icon-512.png` – aby šly hry na iPadu přidat na plochu jako aplikace
- `sw.js` – hry fungují i chvíli bez internetu

Uložené hry jsou v prohlížeči (localStorage): `olicek-svet` a `olicek-letiste`.
