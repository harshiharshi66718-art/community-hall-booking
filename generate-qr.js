const QRCode = require('qrcode');
const path = require('path');

const url = process.argv[2];
if (!url) {
  console.error('Usage: node generate-qr.js <your-deployed-url>');
  console.error('Example: node generate-qr.js https://civicspace.onrender.com/login');
  process.exit(1);
}

const outPath = path.join(__dirname, 'civicspace-qr.png');
QRCode.toFile(
  outPath,
  url,
  {
    width: 500,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: { dark: '#000000', light: '#FFFFFF' }
  },
  (err) => {
    if (err) {
      console.error('Failed to generate QR code:', err);
      process.exit(1);
    }
    console.log(`Permanent QR code saved to: ${outPath}`);
    console.log(`Encoded URL: ${url}`);
  }
);
