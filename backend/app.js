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

// Public gallery read API. Admin-only routes are not mounted in this deployment.
const galleryUserRouter = require('./routes/User-Routes/user.gallery.routes.js');
app.use('/api/v1/user-gallery', galleryUserRouter);

module.exports = app;
