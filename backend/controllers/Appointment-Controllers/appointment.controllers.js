const {ApiError} = require('../../utils/ApiError.utils.js');
const {GetDb} = require('../../database/connect.db.js');
const {getAvailableTimesForDate} = require('../../services/avail.service.js');

//Getting service is done from other files cuz of doubling

const getBlockDatesAndDays = async (req,res) => {
    try {
        const {type} = req.params;

        const db = GetDb();

        const[schedule] = await db.promise().query(
            `SELECT * FROM default_schedules WHERE type = ?`,
            [type]
        );

        const [dayBlock] = await db.promise().query(
            `SELECT * FROM block_slots WHERE type = ?`,
            [type]
        );

        const [dateOverride] = await db.promise().query(
            `SELECT * FROM override_schedules WHERE type = ?`,
            [type]
        );

        return res.status(200)
        .json({
            message: "Avaliablility dates fetched successfully",
            schedule,
            dayBlock,
            dateOverride
        });
    } catch (error) {
        console.log(error?.message || "Error while getting Block Dates And Days");
        res.status(error.statusCode || 500).json({message: error.message});
    }
}

const getTimeforSelectedDate = async (req, res) => {
    try {
        const {currentType, selectedDate} = req.params;
        const times = await getAvailableTimesForDate(currentType, selectedDate);
        return res.status(200)
        .json({
            message: "Time for selected date caught successfully",
            times: times.formattedTimes
        });
    } catch (error) {
        console.log(error?.message || "Error while getting time for selected date");
        res.status(error.statusCode || 500).json({message: error.message});
    }
}

const postBooking = async (req, res) => {
  try {
    const { type, name, phone, serviceId, date, day, time, address } = req.body || {};

    if (!['appointment', 'home_service'].includes(type) || typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
        typeof phone !== 'string' || !/^\d{11}$/.test(phone) || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !/^\d{2}:\d{2}$/.test(time) || !Number.isSafeInteger(Number(serviceId)) || Number(serviceId) < 1) {
      throw new ApiError(400, 'Missing required fields');
    }
    if (type === 'home_service' && (typeof address !== 'string' || !address.trim() || address.trim().length > 500)) {
      throw new ApiError(400, 'Address is required for home service bookings');
    }

    const db = GetDb();

    // Trust boundary — price/name kabhi client se nahi, hamesha DB se
    const [serviceRows] = await db.promise().query(
      'SELECT name, price FROM services WHERE id = ?',
      [serviceId]
    );
    if (serviceRows.length === 0) throw new ApiError(404, 'Service not found');
    const service = serviceRows[0];

    // Availability dobara verify — wahi function jo dates/times dikhane ke liye bana tha
    const availableTimes = await getAvailableTimesForDate(type, date);
    if (!availableTimes.times.includes(time)) {
      throw new ApiError(409, 'This slot is no longer available. Please pick another.');
    }

    try {
      await db.promise().query(
        `INSERT INTO bookings (type, name, phone, service_id, service_name, amount, date, day, time, address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [type, name.trim(), phone, Number(serviceId), service.name, service.price, date, day, time, address?.trim() || null]
      );
    } catch (dbError) {
      if (dbError.code === '23505') {
        throw new ApiError(409, 'This slot was just booked by someone else. Please pick another.');
      }
      throw dbError;
    }

    return res.status(201).json({ message: 'Booked successfully' });
  } catch (error) {
    console.log(error?.message || 'Error while adding booking');
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

//for frontend home side
const getBooking = async (req, res) => {
  try {
      const {phone} = req.params;

      if (!/^\d{11}$/.test(phone)) return res.status(400).json({ message: 'Enter a valid phone number.' });
    
      const db = GetDb();
    
      const [rows] = await db.promise().query(
        `SELECT id, service_name, date, time, type, status FROM bookings WHERE phone = ? ORDER BY date DESC`,
        [phone]
      );
      return res.status(200).json({ bookings: rows });
    }
  catch (error) {
    console.log(error?.message || 'Error fetching bookings by phone');
    res.status(error.statusCode || 500).json({ message: error.message });
  }
}

//for frontend deleting booking
const deleteBooking = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const phone = req.body?.phone;
    if (!Number.isSafeInteger(id) || id < 1 || typeof phone !== 'string' || !/^\d{11}$/.test(phone)) {
      return res.status(400).json({ message: 'Booking details are invalid.' });
    }

    const db = GetDb();

    const result = await db.promise().query(
      `DELETE FROM bookings where id = ? AND phone = ?`,
      [id, phone]
    );

    if (!result?.[0]?.affectedRows) return res.status(404).json({ message: 'Booking not found.' });

    return res.status(200).json({ message: "Booking cancelled successfully" });
  } catch (error) {
    console.log(error?.message || 'Error while deleting booking by id');
    res.status(error.statusCode || 500).json({ message: error.message });
  }
}

module.exports = {
    getBlockDatesAndDays,
    getTimeforSelectedDate,
    postBooking,
    getBooking,
    deleteBooking
}
