const fs = require('fs');
const path = require('path');

const srcDir = 'C:\\Users\\Asus\\.gemini\\antigravity-ide\\brain\\3905934e-818a-40ce-817c-b960d24c2e6e';
const targetSampleDir = 'C:\\Users\\Asus\\CivicSense AI\\sample_photos';
const targetPublicDir = 'C:\\Users\\Asus\\CivicSense AI\\client\\public\\samples';

[targetSampleDir, targetPublicDir].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const files = fs.readdirSync(srcDir);

files.forEach(file => {
  if (file.endsWith('.png')) {
    let destName = file;
    if (file.includes('overflowing_garbage')) destName = 'overflowing_garbage_bin.png';
    else if (file.includes('construction_debris')) destName = 'construction_debris.png';
    else if (file.includes('hazardous_ewaste')) destName = 'hazardous_ewaste_dump.png';

    fs.copyFileSync(path.join(srcDir, file), path.join(targetSampleDir, destName));
    fs.copyFileSync(path.join(srcDir, file), path.join(targetPublicDir, destName));
    console.log(`Copied ${file} -> ${destName}`);
  }
});
