// node scripts/icons.mjs -> the home-screen icon: a torn receipt cut in two.
import sharp from "sharp";
const art = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
<rect width="512" height="512" fill="#07112b"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
<path fill="#fff" d="M128 92h120v310l-20-20-20 20-20-20-20 20-20-20-20 20z"/>
<path fill="#2a62f5" d="M264 122h120v310l-20-20-20 20-20-20-20 20-20-20-20 20z"/>
<path stroke="#07112b" stroke-width="18" d="M154 150h68M154 196h68M154 242h44"/>
<path stroke="#fff" stroke-width="18" d="M290 180h68M290 226h68M290 272h44"/>
</g></svg>`;
for (const [name, size, scale] of [["192", 192, 1], ["512", 512, 1], ["apple", 180, 1], ["maskable", 512, 0.76]])
  await sharp(Buffer.from(art(scale))).resize(size, size).png().toFile(`public/icons/${name}.png`);
