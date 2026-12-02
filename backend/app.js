const cors = require('cors');
const express = require('express');
const cookieparser = require('cookie-parser');
const path = require('path');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5500,http://127.0.0.1:5500')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
    credentials: true,
}));


app.use(express.json());
app.use(cookieparser());
app.use(express.urlencoded({extended: false}));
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

module.exports = app;
