// ================= НАСТРОЙКИ =================
const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzcIlJ6BJ1GYGusR1fBvlRH_AUXfEuYTihN_YzL-ep3Zahx5P_957JKzQZpVo7MNAfv/exec';
// Замените на URL вашего Google Apps Script (после деплоя)

const WORK_START = 9; // Начало работы (часы)
const WORK_END = 20;  // Конец работы (часы)
const SLOT_DURATION = 60; // Длительность слота в минутах (60 = 1 час)

// ================= ИНИЦИАЛИЗАЦИЯ =================
let selectedDate = null;
let selectedTime = null;
let bookedSlots = [];

// Инициализация Flatpickr
const datePicker = flatpickr("#date", {
    locale: "ru",
    dateFormat: "d.m.Y",
    minDate: "today",
    maxDate: new Date().fp_incr(30),
    disable: [
        function(date) {
            return date.getDay() === 0; // Блокируем воскресенья
        }
    ],
    onChange: function(selectedDates, dateStr) {
        selectedDate = dateStr;
        selectedTime = null;
        loadBookedSlots(dateStr);
        generateTimeSlots();
    }
});

// ================= ЗАГРУЗКА ЗАНЯТЫХ СЛОТОВ =================
async function loadBookedSlots(date) {
    try {
        const params = new URLSearchParams({
            action: 'getBooked',
            date: date
        });
        
        const response = await fetch(`${GOOGLE_SCRIPT_URL}?${params}`);
        const data = await response.json();
        
        if (data.success) {
            bookedSlots = data.times;
        } else {
            console.error('Ошибка загрузки:', data.error);
            bookedSlots = [];
        }
    } catch (error) {
        console.error('Ошибка соединения:', error);
        bookedSlots = [];
    }
}

// ================= ГЕНЕРАЦИЯ ВРЕМЕННЫХ СЛОТОВ =================
function generateTimeSlots() {
    const timeSlotsContainer = document.getElementById('timeSlots');
    timeSlotsContainer.innerHTML = '';
    
    if (!selectedDate) {
        timeSlotsContainer.innerHTML = '<p style="color: #999;">Сначала выберите дату</p>';
        return;
    }
    
    for (let hour = WORK_START; hour < WORK_END; hour++) {
        for (let minute = 0; minute < 60; minute += SLOT_DURATION) {
            const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
            const isBooked = bookedSlots.includes(timeString);
            
            const slotElement = document.createElement('div');
            slotElement.className = `time-slot ${isBooked ? 'booked' : ''}`;
            slotElement.textContent = timeString;
            
            if (!isBooked) {
                slotElement.addEventListener('click', () => selectTime(timeString, slotElement));
            }
            
            timeSlotsContainer.appendChild(slotElement);
        }
    }
}

// ================= ВЫБОР ВРЕМЕНИ =================
function selectTime(time, element) {
    // Убираем выделение со всех слотов
    document.querySelectorAll('.time-slot.selected').forEach(slot => {
        slot.classList.remove('selected');
    });
    
    // Выделяем выбранный слот
    element.classList.add('selected');
    selectedTime = time;
    document.getElementById('time').value = time;
}

// ================= МАСКА ТЕЛЕФОНА =================
const phoneInput = document.getElementById('phone');
phoneInput.addEventListener('input', function(e) {
    let x = e.target.value.replace(/\D/g, '').match(/(\d{0,1})(\d{0,3})(\d{0,3})(\d{0,2})(\d{0,2})/);
    e.target.value = '+7';
    if (x[2]) e.target.value += ` (${x[2]})`;
    if (x[3]) e.target.value += ` ${x[3]}`;
    if (x[4]) e.target.value += `-${x[4]}`;
    if (x[5]) e.target.value += `-${x[5]}`;
});

// ================= ОТПРАВКА ФОРМЫ =================
document.getElementById('bookingForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    
    // Валидация
    if (!data.name || !data.phone || !data.date || !data.time || !data.service) {
        showMessage('Пожалуйста, заполните все обязательные поля', 'error');
        return;
    }
    
    // Проверка телефона
    const phoneClean = data.phone.replace(/\D/g, '');
    if (phoneClean.length < 11) {
        showMessage('Введите корректный номер телефона', 'error');
        return;
    }
    
    // Блокируем кнопку
    const submitBtn = document.getElementById('submitBtn');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoader = submitBtn.querySelector('.btn-loader');
    submitBtn.disabled = true;
    btnText.style.display = 'none';
    btnLoader.style.display = 'inline';
    
    try {
        const response = await fetch(GOOGLE_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                ...data,
                timestamp: new Date().toISOString()
            })
        });
        
        // При mode: 'no-cors' ответ может быть пустым
        showMessage('Спасибо! Мы свяжемся с вами для подтверждения записи', 'success');
        document.getElementById('bookingForm').reset();
        selectedDate = null;
        selectedTime = null;
        document.getElementById('timeSlots').innerHTML = '';
        
    } catch (error) {
        showMessage('Произошла ошибка. Пожалуйста, попробуйте позже.', 'error');
        console.error('Ошибка:', error);
    } finally {
        submitBtn.disabled = false;
        btnText.style.display = 'inline';
        btnLoader.style.display = 'none';
    }
});

// ================= ПОКАЗ СООБЩЕНИЙ =================
function showMessage(text, type) {
    const messageDiv = document.getElementById('message');
    messageDiv.textContent = text;
    messageDiv.className = `message ${type}`;
    messageDiv.style.display = 'block';
    
    setTimeout(() => {
        messageDiv.style.display = 'none';
    }, 3000);
}