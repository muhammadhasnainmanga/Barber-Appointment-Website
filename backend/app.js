const cors = require('cors');
const express = require('express');
const cookieparser = require('cookie-parser');
const path = require('path');
const { createRateLimiter, requireTrustedOrigin } = require('./middleware/security.middleware.js');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = new Set((process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean));

app.use((req, res, next) => {
    res.set({
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    });

    if (req.secure || req.get('x-forwarded-proto') === 'https') {
        res.set('Strict-Transport-Security', 'max-age=15552000');
    }

    if (req.path.startsWith('/api/v1/admin') || ['/api/v1/appointment', '/api/v1/bookings', '/api/v1/schedule', '/api/v1/services', '/api/v1/gallery'].some((prefix) => req.path.startsWith(prefix))) {
        res.set('Cache-Control', 'no-store');
    }

    next();
});

app.use(cors({
    origin: (origin, callback) => callback(null, Boolean(origin && allowedOrigins.has(origin))),
    credentials: true,
}));

app.use(requireTrustedOrigin(allowedOrigins));

app.use(express.json({ limit: '32kb' }));
app.use(cookieparser());
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use('/assets', express.static(path.join(__dirname, '..', 'assets')));

//User side service routes
const serviceUserRouter = require('./routes/User-Routes/user.routes.js');
app.use('/api/v1/user', serviceUserRouter);

// Public appointment APIs
const appointmentRoutes = require('./routes/Appointment-Routes/appointment.routes.js');
app.use('/api/v1/appointment', appointmentRoutes);

// Public gallery read API; admin gallery routes are mounted below with authentication.
const galleryUserRouter = require('./routes/User-Routes/user.gallery.routes.js');
app.use('/api/v1/user-gallery', galleryUserRouter);

// Admin endpoints remain protected by verifyJWT except login, logout, and refresh.
const adminRouter = require('./routes/Admin-Routes/admin.routes.js');
const adminBookingsRouter = require('./routes/Admin-Routes/admin.bookings.routes.js');
const adminSchedulesRouter = require('./routes/Admin-Routes/admin.schedules.routes.js');
const adminServicesRouter = require('./routes/Admin-Routes/admin.service.routes.js');
const adminGalleryRouter = require('./routes/Admin-Routes/admin.gallery.routes.js');

app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/bookings', adminBookingsRouter);
app.use('/api/v1/schedule', adminSchedulesRouter);
app.use('/api/v1/services', adminServicesRouter);
app.use('/api/v1/gallery', adminGalleryRouter);

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.too.large' || error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: 'Request body is too large.' });
    }
    if (error.statusCode === 400) {
        return res.status(400).json({ message: error.message });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({ message: 'The uploaded file is not accepted.' });
    }
    console.error('Unhandled API error:', error.message);
    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

module.exports = app;
