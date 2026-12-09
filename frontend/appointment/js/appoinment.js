import { fetchWithCache } from "../../general/js/fetchWithCache.js";
import { initCustomSelect } from './custom-select.js';

const typeToggle = document.getElementById('typeToggle');
const serviceSelect = document.getElementById('service');
const dateSelect = document.getElementById('date');
const timeSelect = document.getElementById('time');
const serviceDropdown = initCustomSelect(serviceSelect);
const dateDropdown = initCustomSelect(dateSelect);
const timeDropdown = initCustomSelect(timeSelect);
const addressGroup = document.getElementById('addressGroup');
const addressField = document.getElementById('address');
const locationLink = document.getElementById('locationLink');
const amountValue = document.getElementById('amountValue');
const bookingForm = document.getElementById('bookingForm');
const confirmationPanel = document.getElementById('confirmationPanel');
const confirmationSummary = document.getElementById('confirmationSummary');
const bookAnotherBtn = document.getElementById('bookAnotherBtn');
const formMessage = document.getElementById('formMessage');
const AppointmentBtn = document.getElementById('appointmentBtn');
const HomeserviceBtn = document.getElementById('homeserviceBtn');
const retryServicesBtn = document.getElementById('retryServicesBtn');
const retryDatesBtn = document.getElementById('retryDatesBtn');
const retryTimesBtn = document.getElementById('retryTimesBtn');
let datesRequestId = 0;
let timesRequestId = 0;

async function fetchAvailability(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function showFormMessage(el, message, type = 'error') {
  if (!el) return;
  el.textContent = message;
  el.classList.remove('form-message-success', 'form-message-error');
  el.classList.add(type === 'success' ? 'form-message-success' : 'form-message-error');
  el.hidden = false;
}

function clearFormMessage(el) {
  if (!el) return;
  el.textContent = '';
  el.classList.remove('form-message-success', 'form-message-error');
  el.hidden = true;
}

function getDay(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.getDay();
}

function formatTime24h(time) {
    const [timePart, modifier] = time.split(' ');
    let [hours, minutes] = timePart.split(':');

    hours = Number(hours);

    if (modifier === 'PM' && hours !== 12) {
        hours += 12;
    }

    if (modifier === 'AM' && hours === 12) {
        hours = 0;
    }

    return `${String(hours).padStart(2, '0')}:${minutes}`;
}

const DAY_ABBR_BY_INDEX = ['sun','mon','tue','wed','thu','fri','sat'];
const params = new URLSearchParams(window.location.search);
let currentType = params.get('type') === 'home_service' ? 'home_service' : 'appointment';

// ---------- Navigation ----------
const navToggle = document.querySelector('.nav-toggle');
const siteHeader = document.querySelector('.site-header');
const navPanel = document.getElementById('appointmentNavPanel');

function closeNavigation() {
  siteHeader?.classList.remove('menu-open');
  navToggle?.setAttribute('aria-expanded', 'false');
  navToggle?.setAttribute('aria-label', 'Open menu');
}

navToggle?.addEventListener('click', () => {
  const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
  siteHeader?.classList.toggle('menu-open', !isOpen);
  navToggle.setAttribute('aria-expanded', String(!isOpen));
  navToggle.setAttribute('aria-label', isOpen ? 'Open menu' : 'Close menu');
});

navPanel?.addEventListener('click', (event) => {
  const clickedLink = event.target.closest('a');
  if (!clickedLink) return;

  navPanel.querySelectorAll('.main-nav a').forEach((link) => {
    link.classList.toggle('is-active', link === clickedLink);
  });
  closeNavigation();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeNavigation();
});

function applyType(type) {
  currentType = type;

  typeToggle.querySelectorAll('.type-option').forEach((btn) => {
    const isActive = btn.dataset.type === type;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-checked', String(isActive));
  });

  const isHomeService = type === 'home_service';
  addressGroup.hidden = !isHomeService;
  addressField.required = isHomeService;
  locationLink.style.display = isHomeService ? 'none' : '';

  clearFormMessage(formMessage);
  //service will be same everytime but dates will change with respect to toggle - so putting this function here
  populateDates(type);
}

typeToggle.addEventListener('click', (e) => {
  const btn = e.target.closest('.type-option');
  if (!btn) return;
  applyType(btn.dataset.type);
});

// ---------- Populate Services (runs once) ----------
async function populateServices() {
  const serviceGroup = serviceSelect.closest('.form-group');
  serviceGroup?.classList.add('is-loading');
  serviceSelect.disabled = true;
  serviceSelect.innerHTML = '<option value="" disabled selected>Loading services…</option>';
  retryServicesBtn.hidden = true;
  try {
    const {data: services, isStale} = await fetchWithCache(
      'cached_services',
      window.apiUrl('/api/v1/appointment/get-services'),
      { method: 'GET', headers: {'Content-Type': 'application/json'} } 
    );

    if (!Array.isArray(services)) throw new Error('Service list is unavailable');
    if(services.length === 0){
      serviceSelect.innerHTML = '<option value="" disabled selected>No services are avaliable</option>';
      serviceSelect.disabled = true;
      return;
    }

    serviceSelect.innerHTML = '<option value="" disabled selected>Choose a service</option>';
    services.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.dataset.price = s.price;
    opt.textContent = `${s.name} — PKR ${s.price} (${s.duration})`;
    serviceSelect.appendChild(opt);
    });
    serviceSelect.disabled = false;

    const params = new URLSearchParams(window.location.search);
    const preselectedServiceId = params.get('service');

    if (preselectedServiceId) {
      const matchExists = [...serviceSelect.options].find(
        (opt) => opt.value === preselectedServiceId
      );

      if (matchExists) {
        serviceSelect.value = preselectedServiceId;
        updateSelectedServicePrice();
        serviceDropdown?.render();
      }
    }
  }catch (error) {
    serviceSelect.innerHTML = '<option value="" disabled selected>Could not load services</option>';
    retryServicesBtn.hidden = false;
    console.log("Error while getting services for appointment");
  } finally {
    serviceGroup?.classList.remove('is-loading');
  }
}

retryServicesBtn.addEventListener('click', populateServices);

function updateSelectedServicePrice() {
  const selected = serviceSelect.selectedOptions[0];
  const price = selected ? selected.dataset.price : null;
  amountValue.textContent = price ? `PKR ${price}` : 'PKR —';
}

serviceSelect.addEventListener('change', updateSelectedServicePrice);

// ---------- Date and time  ----------
function generateTimes(start, end, durationMin) {
  const times = [];
  let [h, m] = start.split(':').map(Number);
  const [endH, endM] = end.split(':').map(Number);
  let cursor = h * 60 + m;
  const endCursor = endH * 60 + endM;
  while (cursor + Number(durationMin) <= endCursor) {
    const hh = Math.floor(cursor / 60);
    const mm = cursor % 60;
    times.push(`${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`);
    cursor += Number(durationMin);
  }
  return times;
}

function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function generateAvailableDates(scheduleRows, dayBlock, dateOverride) {
  // Lookup table banao: 'mon' -> { isOpen, times: [...] }
  //get all the days mon - sun with avaliable dates from defualt schedule
  const scheduleByDay = {};
  scheduleRows.forEach((row) => {
    scheduleByDay[row.day] = {
      isOpen: !!row.is_open,
      times: row.is_open
        ? generateTimes(row.start_time.slice(0, 5), row.end_time.slice(0, 5), row.slot_duration_minutes)
        : [],
    };
  });

  const today = new Date();
  const startDate = new Date(today);
  startDate.setDate(startDate.getDate() + 7);   // min-advance booking window

  const results = [];

  for (let i = 0; i < 30; i++) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + i);
    const isoDate = toISODate(date);
    const dayAbbr = DAY_ABBR_BY_INDEX[date.getDay()];

    const daySchedule = scheduleByDay[dayAbbr];
    if (!daySchedule || !daySchedule.isOpen) continue;   // Step 2 — poora din band

    let availableTimes = {
      dateId: isoDate,
      time : [...daySchedule.times]
    }

    // Step 3a — recurring day/time blocks
    //yhn par block day where time == whole_day hai ko filter kar rhe
    const wholeDayBlocked = dayBlock.some(
      (b) => (b.day === dayAbbr || b.day === 'all') && b.time === 'whole_day'
    );
    if (wholeDayBlocked) {
      availableTimes.time = [];
    } else {
      //filtering specific block times here
      const blockedTimes = dayBlock
        .filter((b) => b.day === dayAbbr || b.day === 'all')
        .map((b) => b.time);
      availableTimes.time = availableTimes.time.filter((t) => !blockedTimes.includes(t));
    }

    // Step 3b — specific-date overrides
    const overrideWholeDay = dateOverride.some((o) => o.date === isoDate && o.time === 'whole_day');
    if (overrideWholeDay) {
      availableTimes.time = [];
    } else {
      //specific time jo block hai override me usko hta rha
      const overrideTimes = dateOverride.filter((o) => o.date === isoDate).map((o) => o.time);
      availableTimes.time = availableTimes.time.filter((t) => !overrideTimes.includes(t));
    }

    //agr upper whole day aya ya single single karke sare times block kar diya us date/day ke tou hum yhn usko result me add nhi karenge
    if (availableTimes.time.length === 0) continue;   // Step 4 — kuch bacha hi nahi, is date ko dikhao hi mat

    const label = date.toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short' });
    results.push({ id: isoDate, label });
  }
  return results;
}

async function populateDates(type) {
  const requestId = ++datesRequestId;
  ++timesRequestId;
  const dateGroup = dateSelect.closest('.form-group');
  timeSelect.closest('.form-group')?.classList.remove('is-loading');
  dateGroup?.classList.add('is-loading');
  dateSelect.disabled = true;
  dateSelect.innerHTML = '<option value="" disabled selected>Loading dates…</option>';
  retryDatesBtn.hidden = true;
  timeSelect.innerHTML = '<option value="" disabled selected>Choose a time</option>';
  timeSelect.disabled = true;
  try {
    const response = await fetchAvailability(window.apiUrl(`/api/v1/appointment/get-dates/${type}`));
    const result = await response.json();

    if (requestId !== datesRequestId) return;

    if (!response.ok) {
      throw new Error('Could not load dates');
    }

    if (!Array.isArray(result.schedule) || !Array.isArray(result.dayBlock) || !Array.isArray(result.dateOverride)) {
      throw new Error('Date availability is incomplete');
    }
    const availableDates = generateAvailableDates(result.schedule, result.dayBlock, result.dateOverride);
    if(availableDates.length === 0){
      dateSelect.innerHTML = '<option value="" disabled selected>No dates avaliable</option>';
      return;
    }

    dateSelect.innerHTML = '<option value="" disabled selected>Choose a date</option>';
    availableDates.forEach((d) => {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = d.label;
      dateSelect.appendChild(opt);
    });
    dateSelect.disabled = false;
  } catch (error) {
    if (requestId !== datesRequestId) return;
    dateSelect.innerHTML = '<option value="" disabled selected>Could not load dates</option>';
    retryDatesBtn.hidden = false;
    console.log(error.message || "Error while getting dates for appointment");
  } finally {
    if (requestId === datesRequestId) dateGroup?.classList.remove('is-loading');
  }
}

retryDatesBtn.addEventListener('click', () => populateDates(currentType));

// ---------- Populate Times (runs when a date is picked) ---------- //
async function populateTimes(selectedDate) {
  const requestId = ++timesRequestId;
  const timeGroup = timeSelect.closest('.form-group');
  timeSelect.innerHTML = '<option value="" disabled selected>Choose a time</option>';
  timeSelect.disabled = true;
  retryTimesBtn.hidden = true;
  if (!selectedDate) return;
  timeGroup?.classList.add('is-loading');
  timeSelect.innerHTML = '<option value="" disabled selected>Loading times…</option>';

  try {
    const response = await fetchAvailability(window.apiUrl(`/api/v1/appointment/get-time/${currentType}/${selectedDate}`));
    const time = await response.json();

    if (requestId !== timesRequestId) return;

    if (!response.ok || !Array.isArray(time.times)) throw new Error('Could not load times');
    if(time.times.length === 0){
      timeSelect.innerHTML = '<option value="" disabled selected>No times available</option>';
      return;
    }

    time.times.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    timeSelect.appendChild(opt);
    });

    timeSelect.disabled = false;
  } catch (error) {
    if (requestId !== timesRequestId) return;
    timeSelect.innerHTML = '<option value="" disabled selected>Could not load time</option>';
    retryTimesBtn.hidden = false;
    console.log(error.message || "Error while getting time for selected date - appointment");
  } finally {
    if (requestId === timesRequestId) timeGroup?.classList.remove('is-loading');
  }
}

dateSelect.addEventListener('change', () => populateTimes(dateSelect.value));
retryTimesBtn.addEventListener('click', () => populateTimes(dateSelect.value));

// ---------- Form submit ----------
bookingForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('fullName').value.trim();
  const phone = document.getElementById('phone').value.trim();

  const serviceOpt = serviceSelect.selectedOptions[0];

  const dateOpt = dateSelect.selectedOptions[0];
  const timeVal = formatTime24h(timeSelect.value);
 

  const day = DAY_ABBR_BY_INDEX[getDay(dateOpt.value)];
  clearFormMessage(formMessage);


  if (!name || !phone || !serviceOpt?.value || !dateOpt?.value || !timeVal) {
    showFormMessage(formMessage, 'Please fill every field before confirming.', 'error');
    return;
  }
  if (currentType === 'home_service' && !addressField.value.trim()) {
    showFormMessage(formMessage, 'Please add your address for a home service booking.', 'error');
    return;
  }

  try {
    const response = await fetch(window.apiUrl('/api/v1/appointment/post-booking'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: currentType, 
        name: name, 
        phone: phone, 
        serviceId: serviceOpt.value, 
        date: dateOpt.value, 
        day: day,
        time: timeVal,
        address: currentType === 'home_service' ? addressField.value.trim() : null,
      })
    });

    if(!response.ok){
      showFormMessage(formMessage, "Failed to book - try again", 'error');
      return
    }

     const summary = `
    ${serviceOpt.textContent.split(' — ')[0]} for ${name} on ${dateOpt.textContent} at ${timeSelect.value}.
    ${currentType === 'home_service' ? "We'll come to you." : 'See you at the shop.'}
    `;

    bookingForm.hidden = true;
    confirmationPanel.hidden = false;
    confirmationSummary.textContent = summary.trim();
    AppointmentBtn.disabled = true;
    HomeserviceBtn.disabled = true;
  } catch (error) {
    showFormMessage(formMessage, error.message || "Server error - Please try again later", 'error');
    console.log(error.message || "Error while saving booking");
  }
});

bookAnotherBtn.addEventListener('click', () => {
  bookingForm.reset();
  serviceDropdown?.render();
  dateDropdown?.render();
  timeDropdown?.render();
  bookingForm.hidden = false;
  confirmationPanel.hidden = true;
  AppointmentBtn.disabled = false;
  HomeserviceBtn.disabled = false;
  clearFormMessage(formMessage);
  applyType(currentType);
  amountValue.textContent = 'PKR —';
});

// ---------- Init ----------
populateServices();
applyType(currentType);
