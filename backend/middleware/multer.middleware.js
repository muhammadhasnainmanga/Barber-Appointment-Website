const multer = require('multer');
const path = require('path');
const fs = require('fs');

const assetsDir = path.join(__dirname, '../../assets/cuts_image');
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../../assets/cuts_image'));   // 🔧 apne folder-structure ke hisaab se adjust karo
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.mimetype];
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.mimetype)) {
      const error = new Error('Only JPG, PNG, and WebP images are allowed.');
      error.statusCode = 400;
      return cb(error);
    }
    cb(null, true);
  },
});

module.exports = upload;
