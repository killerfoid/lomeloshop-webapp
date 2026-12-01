// ═══════════════════════════════════════════════════════════
// ИНИЦИАЛИЗАЦИЯ TELEGRAM WEB APP
// ═══════════════════════════════════════════════════════════

let tg = window.Telegram?.WebApp;
let currentPage = 'home';
let selectedPaymentMethod = null;
let currentProduct = null;
let sbpData = {};
let uploadedFile = null;

// Инициализация при загрузке
document.addEventListener('DOMContentLoaded', () => {
    if (tg) {
        tg.ready();
        tg.expand();
        tg.enableClosingConfirmation();
        
        // Получаем параметры из URL
        const urlParams = new URLSearchParams(window.location.search);
        const productId = urlParams.get('product_id');
        const userId = urlParams.get('user_id');
        
        // Если есть product_id, открываем страницу оплаты
        if (productId && userId) {
            currentProduct = {
                id: productId,
                name: urlParams.get('product') || 'Telegram аккаунт',
                desc: urlParams.get('desc') || 'Гарантия на момент покупки',
                price: parseFloat(urlParams.get('price')) || 0,
                userId: userId,
                methods: (urlParams.get('methods') || 'stars,send,card').split(',')
            };
            
            loadPaymentPage();
            navigateTo('payment');
        } else {
            loadProfileData();
        }
    }
});

// ═══════════════════════════════════════════════════════════
// НАВИГАЦИЯ
// ═══════════════════════════════════════════════════════════

function navigateTo(page) {
    // Скрываем все страницы
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    
    // Показываем нужную
    document.getElementById(page + 'Page').classList.add('active');
    currentPage = page;
    
    // Прокручиваем вверх
    window.scrollTo(0, 0);
}

// ═══════════════════════════════════════════════════════════
// ПРОФИЛЬ
// ═══════════════════════════════════════════════════════════

function loadProfileData() {
    if (tg && tg.initDataUnsafe.user) {
        const user = tg.initDataUnsafe.user;
        const firstName = user.first_name || '';
        const lastName = user.last_name || '';
        const username = user.username || 'username';
        const userId = user.id;
        
        document.getElementById('userName').textContent = firstName + (lastName ? ' ' + lastName : '');
        document.getElementById('userId').textContent = 'ID: ' + userId;
        document.getElementById('userUsername').textContent = '@' + username;
        
        // Загружаем аватарку
        if (user.photo_url) {
            const avatar = document.getElementById('userAvatar');
            avatar.src = user.photo_url;
            avatar.style.display = 'block';
            document.getElementById('avatarPlaceholder').style.display = 'none';
        }
        
        // Обновляем реферальную ссылку
        document.getElementById('refLink').textContent = `https://t.me/lomeloShopsBot?start=ref${userId}`;
    }
    
    // Загружаем данные профиля из бота
    sendDataToBot({action: 'get_profile_data'});
}

function topUpBalance() {
    navigateTo('topup');
}

// ═══════════════════════════════════════════════════════════
// РЕФЕРАЛЬНАЯ СИСТЕМА
// ═══════════════════════════════════════════════════════════

function getReferralLink() {
    if (tg && tg.initDataUnsafe.user) {
        return `https://t.me/lomeloShopsBot?start=ref${tg.initDataUnsafe.user.id}`;
    }
    return 'https://t.me/lomeloShopsBot?start=ref123456';
}

function toggleTooltip() {
    const tooltip = document.getElementById('refTooltip');
    tooltip.classList.toggle('show');
}

// ═══════════════════════════════════════════════════════════
// АККОРДЕОН
// ═══════════════════════════════════════════════════════════

function toggleAccordion(button) {
    const content = button.nextElementSibling;
    const isActive = button.classList.contains('active');
    
    // Закрываем все аккордеоны
    document.querySelectorAll('.accordion-btn').forEach(btn => {
        btn.classList.remove('active');
        const c = btn.nextElementSibling;
        if (c && c.classList.contains('accordion-content')) {
            c.classList.remove('show');
        }
    });
    
    // Открываем текущий, если он был закрыт
    if (!isActive && content) {
        button.classList.add('active');
        content.classList.add('show');
    }
}

function openExternal(url) {
    if (tg) {
        tg.openLink(url);
    } else {
        window.open(url, '_blank');
    }
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА
// ═══════════════════════════════════════════════════════════

function loadPaymentPage() {
    if (!currentProduct) return;
    
    document.getElementById('payProductName').textContent = currentProduct.name;
    document.getElementById('payProductDesc').textContent = currentProduct.desc;
    document.getElementById('payTotalPrice').textContent = currentProduct.price + '₽';
    
    // Скрываем недоступные методы оплаты
    document.querySelectorAll('.payment-option').forEach(option => {
        const method = option.dataset.method;
        if (!currentProduct.methods.includes(method)) {
            option.style.display = 'none';
        }
    });
}

function selectPaymentMethod(method) {
    selectedPaymentMethod = method;
    
    // Снимаем выделение
    document.querySelectorAll('.payment-option').forEach(opt => {
        opt.classList.remove('selected');
    });
    
    // Выделяем выбранный
    document.querySelector(`[data-method="${method}"]`).classList.add('selected');
    
    // Активируем кнопку
    const btn = document.getElementById('payBtn');
    btn.disabled = false;
    btn.textContent = 'Оплатить ' + currentProduct.price + '₽';
}

async function processPayment() {
    if (!selectedPaymentMethod || !currentProduct) return;
    
    switch (selectedPaymentMethod) {
        case 'stars':
            await payWithStars();
            break;
        case 'send':
            await payWithSend();
            break;
        case 'card':
            showSbpModal();
            break;
    }
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА STARS
// ═══════════════════════════════════════════════════════════

async function payWithStars() {
    showLoader();
    
    try {
        // Отправляем запрос боту на создание инвойса Stars
        if (tg) {
            const invoiceData = {
                action: 'create_stars_invoice',
                product_id: currentProduct.id,
                user_id: currentProduct.userId,
                amount: currentProduct.price
            };
            
            tg.sendData(JSON.stringify(invoiceData));
            
            setTimeout(() => {
                hideLoader();
                showSuccess('Инвойс создан! Оплатите в боте');
                setTimeout(() => tg.close(), 2000);
            }, 1000);
        }
    } catch (error) {
        hideLoader();
        if (tg) {
            tg.showAlert('Ошибка создания инвойса: ' + error.message);
        }
    }
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА @SEND (CRYPTOBOT)
// ═══════════════════════════════════════════════════════════

async function payWithSend() {
    showLoader();
    
    try {
        const invoiceData = {
            action: 'create_send_invoice',
            product_id: currentProduct.id,
            user_id: currentProduct.userId,
            amount: currentProduct.price
        };
        
        if (tg) {
            tg.sendData(JSON.stringify(invoiceData));
            
            setTimeout(() => {
                hideLoader();
                showSuccess('Инвойс создан! Проверьте бот');
                setTimeout(() => tg.close(), 2000);
            }, 1000);
        }
    } catch (error) {
        hideLoader();
        if (tg) {
            tg.showAlert('Ошибка: ' + error.message);
        }
    }
}

// ═══════════════════════════════════════════════════════════
// ОПЛАТА СБП
// ═══════════════════════════════════════════════════════════

function showSbpModal() {
    document.getElementById('sbpAmount').textContent = currentProduct.price + '₽';
    openModal('sbpModal');
}

function sbpNext() {
    const userName = document.getElementById('sbpUserName').value.trim();
    const bank = document.querySelector('input[name="bank"]:checked').value;
    const comment = document.getElementById('sbpComment').value;
    
    if (!userName) {
        if (tg) {
            tg.showAlert('Укажите ваше имя');
        } else {
            alert('Укажите ваше имя');
        }
        return;
    }
    
    if (!comment) {
        if (tg) {
            tg.showAlert('Выберите комментарий');
        } else {
            alert('Выберите комментарий');
        }
        return;
    }
    
    // Сохраняем данные
    sbpData = {
        userName: userName,
        bank: bank === 'tbank' ? 'Т-Банк' : 'ВТБ',
        bankValue: bank,
        comment: comment,
        amount: currentProduct.price
    };
    
    // Показываем подтверждение
    document.getElementById('confirmName').textContent = sbpData.userName;
    document.getElementById('confirmBank').textContent = sbpData.bank + ' (+7 953 432-65-84)';
    document.getElementById('confirmComment').textContent = sbpData.comment;
    document.getElementById('confirmAmount').textContent = sbpData.amount + '₽';
    
    closeModal('sbpModal');
    openModal('sbpReceiptModal');
}

function sbpBack() {
    closeModal('sbpReceiptModal');
    openModal('sbpModal');
}

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Проверка типа файла
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
        if (tg) {
            tg.showAlert('Выберите JPG, PNG или PDF файл');
        } else {
            alert('Выберите JPG, PNG или PDF файл');
        }
        return;
    }
    
    // Проверка размера (макс 10MB)
    if (file.size > 10 * 1024 * 1024) {
        if (tg) {
            tg.showAlert('Файл слишком большой. Максимум 10MB');
        } else {
            alert('Файл слишком большой. Максимум 10MB');
        }
        return;
    }
    
    uploadedFile = file;
    
    // Показываем превью
    document.getElementById('uploadArea').style.display = 'none';
    document.getElementById('filePreview').style.display = 'block';
    document.getElementById('fileName').textContent = file.name;
    document.getElementById('sbpConfirmBtn').disabled = false;
}

function confirmSbpPayment() {
    if (!uploadedFile) {
        if (tg) {
            tg.showAlert('Загрузите чек об оплате');
        } else {
            alert('Загрузите чек об оплате');
        }
        return;
    }
    
    closeModal('sbpReceiptModal');
    showLoader();
    
    // Конвертируем файл в base64
    const reader = new FileReader();
    reader.onload = function(e) {
        const base64 = e.target.result;
        
        // Отправляем данные боту
        const paymentData = {
            action: 'sbp_payment_with_receipt',
            product_id: currentProduct.id,
            user_id: currentProduct.userId,
            amount: currentProduct.price,
            userName: sbpData.userName,
            bank: sbpData.bank,
            comment: sbpData.comment,
            receipt: base64,
            fileName: uploadedFile.name
        };
        
        if (tg) {
            tg.sendData(JSON.stringify(paymentData));
        }
        
        setTimeout(() => {
            hideLoader();
            showSuccess('Заявка отправлена! Администратор проверит платёж и чек');
            setTimeout(() => {
                if (tg) tg.close();
            }, 3000);
        }, 1500);
    };
    
    reader.readAsDataURL(uploadedFile);
}

// ═══════════════════════════════════════════════════════════
// МОДАЛЬНЫЕ ОКНА
// ═══════════════════════════════════════════════════════════

function openModal(modalId) {
    document.getElementById(modalId).classList.add('show');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('show');
    
    // Сброс формы при закрытии
    if (modalId === 'sbpModal') {
        navigateTo('home');
    }
    
    if (modalId === 'sbpReceiptModal') {
        // Сброс файла
        uploadedFile = null;
        document.getElementById('uploadArea').style.display = 'block';
        document.getElementById('filePreview').style.display = 'none';
        document.getElementById('sbpConfirmBtn').disabled = true;
        document.getElementById('fileInput').value = '';
    }
}

function closeSuccessModal() {
    closeModal('successModal');
    if (tg) {
        tg.close();
    } else {
        navigateTo('home');
    }
}

function showSuccess(message) {
    document.getElementById('successMessage').textContent = message;
    openModal('successModal');
}

// ═══════════════════════════════════════════════════════════
// ЛОАДЕР
// ═══════════════════════════════════════════════════════════

function showLoader() {
    document.getElementById('loader').classList.add('show');
}

function hideLoader() {
    document.getElementById('loader').classList.remove('show');
}

// ═══════════════════════════════════════════════════════════
// УТИЛИТЫ
// ═══════════════════════════════════════════════════════════

function copyText(text) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            if (tg) {
                tg.showPopup({
                    title: 'Скопировано!',
                    message: text,
                    buttons: [{type: 'ok'}]
                });
            } else {
                alert('Скопировано: ' + text);
            }
        });
    } else {
        // Fallback для старых браузеров
        const input = document.createElement('input');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        
        if (tg) {
            tg.showAlert('Скопировано: ' + text);
        } else {
            alert('Скопировано: ' + text);
        }
    }
}

// ═══════════════════════════════════════════════════════════
// ОБРАБОТКА ДАННЫХ ОТ БОТА
// ═══════════════════════════════════════════════════════════

if (tg) {
    tg.onEvent('invoice_closed', (data) => {
        if (data.status === 'paid') {
            showSuccess('Оплата успешна! Товар будет доставлен');
        } else if (data.status === 'cancelled') {
            if (tg) tg.showAlert('Оплата отменена');
        }
    });
}


// ═══════════════════════════════════════════════════════════
// ПОДДЕРЖКА
// ═══════════════════════════════════════════════════════════

let currentTickets = [];
let currentTicketId = null;

function switchTab(tab) {
    // Переключаем активную вкладку
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    if (tab === 'create') {
        document.querySelector('.tab-btn:first-child').classList.add('active');
        document.getElementById('createTicket').classList.add('active');
    } else {
        document.querySelector('.tab-btn:last-child').classList.add('active');
        document.getElementById('listTickets').classList.add('active');
        loadTickets();
    }
}

function submitTicket() {
    const subject = document.getElementById('ticketSubject').value.trim();
    const message = document.getElementById('ticketMessage').value.trim();
    
    if (!subject || !message) {
        if (tg) {
            tg.showAlert('Заполните все поля');
        } else {
            alert('Заполните все поля');
        }
        return;
    }
    
    if (message.length < 10) {
        if (tg) {
            tg.showAlert('Описание слишком короткое (минимум 10 символов)');
        } else {
            alert('Описание слишком короткое');
        }
        return;
    }
    
    showLoader();
    
    // Отправляем обращение боту
    const ticketData = {
        action: 'create_support_ticket',
        user_id: tg?.initDataUnsafe?.user?.id,
        subject: subject,
        message: message
    };
    
    if (tg) {
        tg.sendData(JSON.stringify(ticketData));
    }
    
    setTimeout(() => {
        hideLoader();
        document.getElementById('ticketSubject').value = '';
        document.getElementById('ticketMessage').value = '';
        showSuccess('Обращение отправлено! Мы ответим в ближайшее время');
        setTimeout(() => {
            closeSuccessModal();
            switchTab('list');
        }, 2000);
    }, 1000);
}

function loadTickets() {
    // Запрашиваем список обращений у бота
    if (tg) {
        const data = {
            action: 'get_support_tickets',
            user_id: tg.initDataUnsafe.user.id
        };
        // В реальности бот отправит данные через onEvent
        // Пока показываем заглушку
        displayTickets([]);
    }
}

function displayTickets(tickets) {
    const container = document.getElementById('ticketsList');
    
    if (tickets.length === 0) {
        container.innerHTML = '<p class="empty-state">У вас пока нет обращений</p>';
        return;
    }
    
    container.innerHTML = tickets.map(ticket => `
        <div class="ticket-item" onclick="openTicket(${ticket.id})">
            <div class="ticket-item-header">
                <div class="ticket-item-title">${ticket.subject}</div>
                <span class="ticket-status ${ticket.status}">${getStatusText(ticket.status)}</span>
            </div>
            <div class="ticket-item-preview">${ticket.lastMessage}</div>
            <div class="ticket-item-footer">
                <span>Обращение #${ticket.id}</span>
                <span>${ticket.date}</span>
            </div>
        </div>
    `).join('');
}

function getStatusText(status) {
    const texts = {
        'open': 'Открыто',
        'waiting': 'Ожидает ответа',
        'closed': 'Закрыто'
    };
    return texts[status] || status;
}

function openTicket(ticketId) {
    currentTicketId = ticketId;
    
    // Запрашиваем детали обращения
    if (tg) {
        const data = {
            action: 'get_ticket_details',
            user_id: tg.initDataUnsafe.user.id,
            ticket_id: ticketId
        };
        // Бот отправит данные
    }
    
    // Временно показываем заглушку
    document.getElementById('ticketViewId').textContent = ticketId;
    document.getElementById('ticketViewSubject').textContent = 'Загрузка...';
    document.getElementById('ticketViewStatus').className = 'ticket-status open';
    document.getElementById('ticketViewStatus').textContent = 'Открыто';
    
    navigateTo('ticketView');
}

function displayTicketMessages(messages) {
    const container = document.getElementById('ticketMessages');
    
    container.innerHTML = messages.map(msg => `
        <div class="ticket-message ${msg.isAdmin ? 'admin' : 'user'}">
            <div class="ticket-message-header">
                <span class="ticket-message-author">${msg.isAdmin ? '👨‍💼 Поддержка' : '👤 Вы'}</span>
                <span class="ticket-message-time">${msg.time}</span>
            </div>
            <div class="ticket-message-text">${msg.text}</div>
        </div>
    `).join('');
    
    // Прокручиваем вниз
    container.scrollTop = container.scrollHeight;
}

function sendTicketReply() {
    const text = document.getElementById('ticketReplyText').value.trim();
    
    if (!text) {
        if (tg) tg.showAlert('Напишите сообщение');
        return;
    }
    
    showLoader();
    
    // Отправляем ответ
    const data = {
        action: 'reply_to_ticket',
        user_id: tg?.initDataUnsafe?.user?.id,
        ticket_id: currentTicketId,
        message: text
    };
    
    if (tg) {
        tg.sendData(JSON.stringify(data));
    }
    
    setTimeout(() => {
        hideLoader();
        document.getElementById('ticketReplyText').value = '';
        showSuccess('Сообщение отправлено');
    }, 1000);
}

// ═══════════════════════════════════════════════════════════
// ПОПОЛНЕНИЕ БАЛАНСА
// ═══════════════════════════════════════════════════════════

let selectedTopupMethod = null;

function setTopupAmount(amount) {
    document.getElementById('topupAmount').value = amount;
}

function selectTopupMethod(method) {
    selectedTopupMethod = method;
    
    // Снимаем выделение со всех
    document.querySelectorAll('#topupPage .payment-option').forEach(opt => {
        opt.classList.remove('selected');
    });
    
    // Выделяем выбранный
    document.querySelector(`#topupPage [data-method="${method}"]`).classList.add('selected');
    
    // Активируем кнопку
    const amount = document.getElementById('topupAmount').value;
    const btn = document.getElementById('topupBtn');
    
    if (amount && parseFloat(amount) > 0) {
        btn.disabled = false;
        btn.textContent = `Пополнить на ${amount}₽`;
    }
}

// Следим за изменением суммы
document.addEventListener('DOMContentLoaded', () => {
    const amountInput = document.getElementById('topupAmount');
    if (amountInput) {
        amountInput.addEventListener('input', function() {
            const amount = parseFloat(this.value);
            const btn = document.getElementById('topupBtn');
            
            if (amount > 0 && selectedTopupMethod) {
                btn.disabled = false;
                btn.textContent = `Пополнить на ${amount}₽`;
            } else {
                btn.disabled = true;
                btn.textContent = selectedTopupMethod ? 'Укажите сумму' : 'Выберите способ оплаты';
            }
        });
    }
});

function processTopup() {
    const amount = parseFloat(document.getElementById('topupAmount').value);
    
    if (!amount || amount <= 0) {
        if (tg) tg.showAlert('Укажите сумму');
        return;
    }
    
    if (amount < 1) {
        if (tg) tg.showAlert('Минимальная сумма 1₽');
        return;
    }
    
    if (amount > 100000) {
        if (tg) tg.showAlert('Максимальная сумма 100,000₽');
        return;
    }
    
    if (!selectedTopupMethod) {
        if (tg) tg.showAlert('Выберите способ оплаты');
        return;
    }
    
    // Временно сохраняем данные для СБП
    if (selectedTopupMethod === 'card') {
        currentProduct = {
            id: 0,
            name: 'Пополнение баланса',
            desc: 'Пополнение баланса магазина',
            price: amount,
            userId: tg?.initDataUnsafe?.user?.id,
            methods: ['card']
        };
        showSbpModal();
        return;
    }
    
    showLoader();
    
    // Отправляем запрос на создание инвойса
    const data = {
        action: selectedTopupMethod === 'stars' ? 'create_stars_topup' : 'create_send_topup',
        user_id: tg?.initDataUnsafe?.user?.id,
        amount: amount
    };
    
    if (tg) {
        tg.sendData(JSON.stringify(data));
    }
    
    setTimeout(() => {
        hideLoader();
        showSuccess('Инвойс создан! Проверьте бот');
        setTimeout(() => {
            if (tg) tg.close();
        }, 2000);
    }, 1000);
}

// Вспомогательная функция для отправки данных боту
function sendDataToBot(data) {
    if (tg) {
        tg.sendData(JSON.stringify(data));
    }
}
