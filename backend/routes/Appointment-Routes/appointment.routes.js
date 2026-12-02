const express = require('express');
const appointmentRouter = express.Router();
const {getBlockDatesAndDays, getTimeforSelectedDate, postBooking, getBooking, deleteBooking} = require('../../controllers/Appointment-Controllers/appointment.controllers.js');
const {getService} = require('../../controllers/Admin-Controllers/admin.service.controller.js');
const {createRateLimiter} = require('../../middleware/security.middleware.js');

const bookingRateLimit = createRateLimiter({ limit: 5, windowMs: 10 * 60 * 1000, message: 'Too many booking attempts. Please wait and try again.' });
const lookupRateLimit = createRateLimiter({ limit: 15, windowMs: 15 * 60 * 1000, message: 'Too many booking lookups. Please wait and try again.' });
const cancellationRateLimit = createRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000, message: 'Too many cancellation attempts. Please wait and try again.' });


appointmentRouter.route('/get-dates/:type').get(getBlockDatesAndDays);

appointmentRouter.route('/get-services').get(getService);

appointmentRouter.route('/get-time/:currentType/:selectedDate').get(getTimeforSelectedDate);

appointmentRouter.route('/post-booking').post(bookingRateLimit, postBooking);

//for lookup fronted home side - general lookup.js ke andr hai code
appointmentRouter.route('/get-booking/:phone').get(lookupRateLimit, getBooking);

//for lookup for deleteing
appointmentRouter.route('/delete-booking/:id').delete(cancellationRateLimit, deleteBooking);



module.exports = appointmentRouter;
