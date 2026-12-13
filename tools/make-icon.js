// Gera renderer/icon.png e icon.ico (rode com: electron tools/make-icon.js)
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const html = `<html><body style="margin:0;background:transparent"><canvas id="c" width="256" height="256"></canvas><script>
const c=document.getElementById('c').getContext('2d');
c.fillStyle='#07080b';c.beginPath();c.roundRect(8,8,240,240,64);c.fill();
const g=c.createRadialGradient(128,128,10,128,128,130);g.addColorStop(0,'rgba(47,123,255,.55)');g.addColorStop(1,'rgba(47,123,255,0)');c.fillStyle=g;c.fillRect(8,8,240,240);
c.strokeStyle='#5aa2ff';c.lineWidth=10;c.shadowColor='#2f7bff';c.shadowBlur=24;c.beginPath();c.arc(128,128,82,0,Math.PI*2);c.stroke();
c.shadowBlur=18;c.fillStyle='#ffffff';c.font='800 120px Bahnschrift, Segoe UI';c.textAlign='center';c.textBaseline='middle';c.fillText('B',131,134);
</script></body></html>`;

app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 256, height: 256, show: false, transparent: true, frame: false });
  await w.loadURL('data:text/html,' + encodeURIComponent(html));
  const dataUrl = await w.webContents.executeJavaScript('document.getElementById("c").toDataURL("image/png")');
  const png = Buffer.from(dataUrl.split(',')[1], 'base64');
  const root = path.join(__dirname, '..');
  fs.writeFileSync(path.join(root, 'renderer', 'icon.png'), png);
  // ICO com uma imagem PNG 256x256 embutida.
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
  head.writeUInt8(0, 6); head.writeUInt8(0, 7); head.writeUInt8(0, 8); head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
  fs.writeFileSync(path.join(root, 'icon.ico'), Buffer.concat([head, png]));
  app.quit();
});
