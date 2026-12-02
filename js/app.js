(() => {
  'use strict';
  const products = window.DUBODAR_PRODUCTS || [];
  const byId = new Map(products.map(p => [p.id, p]));
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const storage = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(`dubodar:${key}:v1`)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(`dubodar:${key}:v1`, JSON.stringify(value)); return true; } catch { return false; } }
  };
  const savedCart = storage.get('cart', []);
  const savedFavorites = storage.get('favorites', []);
  const state = {
    cart: Array.isArray(savedCart) ? savedCart.filter(i => i && byId.has(i.id) && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= 99).reduce((items, item) => {
      if (!items.some(i => i.id === item.id)) items.push({ id: item.id, quantity: item.quantity });
      return items;
    }, []) : [],
    favorites: new Set(Array.isArray(savedFavorites) ? savedFavorites.filter(id => byId.has(id)) : []),
    category: 'all', sort: 'featured', favoritesOnly: false, request: null
  };
  const grid = $('#product-grid');
  const productDialog = $('#product-dialog');
  const cartDialog = $('#cart-dialog');
  const orderDialog = $('#order-dialog');
  const form = $('#order-form');
  let toastTimer;

  function notify(message, error = false) {
    const toast = $('.toast');
    clearTimeout(toastTimer);
    // A toast inside the active native dialog stays visible in the top layer.
    ($('dialog[open]') || document.body).append(toast);
    toast.textContent = message;
    toast.classList.toggle('is-error', error);
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; document.body.append(toast); }, 3400);
  }
  function updateCounts() {
    const count = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    $('.cart-count').textContent = count;
    $('.cart-toggle').setAttribute('aria-label', `Открыть корзину, изделий: ${count}`);
    $('.favorite-count').textContent = state.favorites.size;
    $('.favorite-count').hidden = state.favorites.size === 0;
    $('.favorites-toggle').setAttribute('aria-label', `Избранные изделия: ${state.favorites.size}`);
  }
  function persistCart() {
    const saved = storage.set('cart', state.cart);
    if (!saved) notify('Корзина доступна до закрытия страницы: хранилище браузера недоступно.');
    updateCounts();
    return saved;
  }
  function renderProducts() {
    const visible = products.filter(p => (state.category === 'all' || p.categories.includes(state.category)) && (!state.favoritesOnly || state.favorites.has(p.id)));
    if (state.sort === 'price-asc') visible.sort((a, b) => a.price - b.price);
    if (state.sort === 'price-desc') visible.sort((a, b) => b.price - a.price);
    if (state.sort === 'name') visible.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    $('.filter-status').hidden = !state.favoritesOnly;
    $('.filter-status span').textContent = `Ваше избранное · ${visible.length}`;
    grid.innerHTML = visible.length ? visible.map(p => {
      const favorite = state.favorites.has(p.id), name = escape(p.name), id = escape(p.id);
      return `<article class="product-card" data-product="${id}">
        <div class="product-image-wrap"><button class="product-image-button" type="button" data-detail="${id}" aria-label="Подробнее: ${name}"><span class="product-photo photo-${escape(p.photo)}" role="img" aria-label="${name}, ${escape(p.material)}"></span></button>
        ${p.badge ? `<span class="product-badge${p.id === 'bowl' ? ' special' : ''}">${escape(p.badge)}</span>` : ''}
        <button class="favorite-button${favorite ? ' is-favorite' : ''}" type="button" data-favorite="${id}" aria-pressed="${favorite}" aria-label="${favorite ? 'Убрать из избранного' : 'В избранное'}: ${name}">${icon('heart')}</button></div>
        <div class="product-meta">${escape(p.material)} · ${escape(p.label)}</div><h3 class="product-name"><button type="button" data-detail="${id}">${name}</button></h3>
        <p class="product-description">${escape(p.description)}</p><div class="product-bottom"><strong class="product-price">${money(p.price)}</strong><button class="add-to-cart" type="button" data-add="${id}" aria-label="В корзину: ${name}">В корзину ${icon('plus')}</button></div></article>`;
    }).join('') : `<div class="empty-state">${icon('heart')}<h3>Здесь будут ваши находки</h3><p>Нажмите на сердечко у вещи, которая вам приглянулась.</p><button class="button button-outline" type="button" data-reset-filters>Посмотреть все изделия</button></div>`;
  }
  function resetFilters() {
    state.favoritesOnly = false; state.category = 'all';
    $$('.category-tab').forEach(b => { const active = b.dataset.category === 'all'; b.classList.toggle('active', active); b.setAttribute('aria-pressed', active); });
    renderProducts();
  }
  function toggleFavorite(id) {
    if (!byId.has(id)) return;
    state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id);
    const saved = storage.set('favorites', [...state.favorites]);
    updateCounts();
    if (state.favoritesOnly) {
      renderProducts(); (grid.querySelector('.favorite-button') || $('[data-reset-filters]'))?.focus({ preventScroll: true });
    } else {
      const b = grid.querySelector(`[data-favorite="${id}"]`), favorite = state.favorites.has(id);
      b.classList.toggle('is-favorite', favorite); b.setAttribute('aria-pressed', favorite);
      b.setAttribute('aria-label', `${favorite ? 'Убрать из избранного' : 'В избранное'}: ${byId.get(id).name}`);
    }
    notify(saved ? (state.favorites.has(id) ? 'Вещь сохранена в избранном' : 'Вещь убрана из избранного') : 'Избранное доступно до закрытия страницы.');
  }
  function showProduct(id) {
    const p = byId.get(id); if (!p) return;
    $('#product-detail').innerHTML = `<div class="product-detail-layout"><div class="product-photo detail-photo photo-${escape(p.photo)}" role="img" aria-label="${escape(p.name)}"></div><div class="detail-info"><div class="eyebrow">ВЕЩЬ С ДОБРОЙ ИСТОРИЕЙ</div><h2 id="product-dialog-title">${escape(p.name)}</h2><p>${escape(p.details)}</p><ul class="detail-specs"><li><span>Дерево</span><span>${escape(p.material)}</span></li><li><span>Размер</span><span>${escape(p.size)}</span></li><li><span>Изготовление</span><span>Ручная работа</span></li></ul><strong class="product-price">${money(p.price)}</strong><button class="button button-red" type="button" data-add="${escape(p.id)}">${icon('bag')} Добавить в корзину</button><p class="detail-note">Пример изделия и цены для демонстрации вёрстки. Изображение создано с помощью ИИ.</p></div></div>`;
    productDialog.showModal();
  }
  function addToCart(id) {
    if (!byId.has(id)) return;
    const item = state.cart.find(i => i.id === id);
    if (item?.quantity >= 99) return notify('В одном заказе можно выбрать до 99 одинаковых изделий.');
    item ? item.quantity++ : state.cart.push({ id, quantity: 1 });
    const saved = persistCart();
    if (productDialog.open) productDialog.close();
    notify(saved ? `${byId.get(id).name} — в корзине` : 'Изделие в корзине. Выбор доступен до закрытия страницы.');
  }
  const total = () => state.cart.reduce((sum, item) => sum + byId.get(item.id).price * item.quantity, 0);
  function renderCart() {
    $('#cart-items').innerHTML = state.cart.length ? state.cart.map(item => {
      const p = byId.get(item.id), name = escape(p.name), id = escape(item.id);
      return `<article class="cart-line"><div class="product-photo cart-line-photo photo-${escape(p.photo)}" role="img" aria-label="${name}"></div><div class="cart-line-info"><div class="cart-line-heading"><h3>${name}</h3><button class="remove-item" type="button" data-remove="${id}" aria-label="Убрать из корзины: ${name}">${icon('close')}</button></div><p>${escape(p.material)} · ${escape(p.size)}</p><div class="cart-line-bottom"><div class="quantity-control" aria-label="Количество: ${name}"><button type="button" data-quantity="${id}" data-delta="-1" aria-label="Уменьшить количество: ${name}">${icon('minus')}</button><span aria-live="polite">${item.quantity}</span><button type="button" data-quantity="${id}" data-delta="1" aria-label="Увеличить количество: ${name}" ${item.quantity >= 99 ? 'disabled' : ''}>${icon('plus')}</button></div><strong>${money(p.price * item.quantity)}</strong></div></div></article>`;
    }).join('') : `<div class="cart-empty">${icon('bag')}<h3>Ваша история ещё впереди</h3><p>Загляните в мастерскую — возможно, там вас уже ждёт особенная вещь.</p><button class="button button-red" type="button" data-back-to-catalog>Посмотреть изделия</button></div>`;
    $('#cart-footer').innerHTML = state.cart.length ? `<div class="cart-totals"><div class="cart-total-row"><span>Стоимость изделий</span><strong>${money(total())}</strong></div><p>Доставка обсуждается с мастером отдельно. Цены демонстрационные.</p><button class="button button-red" type="button" data-checkout>Подготовить заказ</button><button class="text-link" type="button" data-close-dialog>Продолжить выбирать</button></div>` : '';
  }
  function openOrder(type = 'custom') {
    if (type === 'cart' && !state.cart.length) return;
    if (cartDialog.open) cartDialog.close(); if (productDialog.open) productDialog.close();
    const previous = storage.get('request', null);
    form.reset();
    for (const field of ['name', 'contact']) {
      form.elements[field].setCustomValidity('');
      if (previous && typeof previous[field] === 'string') form.elements[field].value = previous[field].slice(0, field === 'name' ? 80 : 120);
    }
    form.elements.message.setCustomValidity('');
    if (previous?.type === type && typeof previous.message === 'string') form.elements.message.value = previous.message.slice(0, 2000);
    form.elements.order_type.value = type; form.elements.message.required = type === 'custom';
    form.elements.message.placeholder = type === 'cart' ? 'Пожелания к заказу, упаковке или доставке…' : 'Что хочется создать? Размер, дерево, особые детали…';
    $('#order-title').textContent = type === 'cart' ? 'Ваш заказ начинается здесь' : 'Расскажите о задумке';
    $('#order-intro').textContent = type === 'cart' ? 'Оставьте контакты и пожелания. Подготовим черновик заказа.' : 'Начнём с пары слов о вас и вашей идее.';
    $('#order-summary').hidden = type !== 'cart';
    $('#order-summary').innerHTML = type === 'cart' ? `<strong>Ваши изделия · ${money(total())}</strong>${state.cart.map(i => `<p>${escape(byId.get(i.id).name)} × ${i.quantity}</p>`).join('')}` : '';
    $('.order-form-content').hidden = false; $('.order-success').hidden = true;
    orderDialog.showModal();
  }
  function closeMenu() {
    $('#mobile-nav').hidden = true;
    $('.menu-toggle').setAttribute('aria-expanded', 'false'); $('.menu-toggle').setAttribute('aria-label', 'Открыть меню');
    $('.menu-toggle use').setAttribute('href', '#i-menu');
  }
  function showFavorites() {
    resetFilters(); state.favoritesOnly = true; renderProducts(); closeMenu();
    $('#catalog').scrollIntoView({ behavior: 'smooth' });
    $('#catalog-title').setAttribute('tabindex', '-1'); $('#catalog-title').focus({ preventScroll: true });
  }
  document.addEventListener('click', event => {
    const b = event.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-detail')) showProduct(b.dataset.detail);
    if (b.hasAttribute('data-favorite')) toggleFavorite(b.dataset.favorite);
    if (b.hasAttribute('data-add')) addToCart(b.dataset.add);
    if (b.hasAttribute('data-close-dialog')) b.closest('dialog')?.close();
    if (b.hasAttribute('data-reset-filters')) resetFilters();
    if (b.hasAttribute('data-checkout')) openOrder('cart');
    if (b.hasAttribute('data-back-to-catalog')) { cartDialog.close(); $('#catalog').scrollIntoView({ behavior: 'smooth' }); }
    if (b.hasAttribute('data-remove')) {
      state.cart = state.cart.filter(i => i.id !== b.dataset.remove); persistCart(); renderCart();
      ($('#cart-items .remove-item') || $('#cart-items button'))?.focus({ preventScroll: true });
    }
    if (b.hasAttribute('data-quantity')) {
      const item = state.cart.find(i => i.id === b.dataset.quantity); if (!item) return;
      item.quantity = Math.min(99, item.quantity + Number(b.dataset.delta));
      if (item.quantity <= 0) state.cart = state.cart.filter(i => i.id !== item.id);
      persistCart(); renderCart();
      ($(`[data-quantity="${item.id}"][data-delta="${b.dataset.delta}"]`) || $('#cart-items button'))?.focus({ preventScroll: true });
    }
  });
  $$('.category-tab').forEach(b => b.addEventListener('click', () => {
    state.category = b.dataset.category;
    $$('.category-tab').forEach(tab => { const active = tab === b; tab.classList.toggle('active', active); tab.setAttribute('aria-pressed', active); });
    renderProducts();
  }));
  $('#catalog-sort').addEventListener('change', e => { state.sort = e.target.value; renderProducts(); });
  $('.filter-status button').addEventListener('click', resetFilters);
  $('.favorites-toggle').addEventListener('click', showFavorites); $('.mobile-favorites').addEventListener('click', showFavorites);
  $('.cart-toggle').addEventListener('click', () => { closeMenu(); renderCart(); cartDialog.showModal(); });
  $$('.custom-order-button').forEach(b => b.addEventListener('click', () => openOrder()));
  $('.menu-toggle').addEventListener('click', () => {
    const nav = $('#mobile-nav'); nav.hidden = !nav.hidden;
    $('.menu-toggle').setAttribute('aria-expanded', String(!nav.hidden));
    $('.menu-toggle').setAttribute('aria-label', nav.hidden ? 'Открыть меню' : 'Закрыть меню');
    $('.menu-toggle use').setAttribute('href', nav.hidden ? '#i-menu' : '#i-close');
  });
  $$('#mobile-nav a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('click', e => { if (!e.target.closest('.site-header')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  window.matchMedia('(min-width: 992px)').addEventListener('change', e => { if (e.matches) closeMenu(); });
  $$('dialog').forEach(dialog => {
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => { const toast = dialog.querySelector('.toast'); if (toast) { toast.hidden = true; document.body.append(toast); } });
  });
  ['name', 'contact', 'message'].forEach(name => form.elements[name].addEventListener('input', () => form.elements[name].setCustomValidity('')));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = form.elements.name.value.trim(), contact = form.elements.contact.value.trim(), message = form.elements.message.value.trim(), type = form.elements.order_type.value;
    if (name.length < 2) form.elements.name.setCustomValidity('Укажите имя: минимум два символа.');
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact), digits = contact.replace(/\D/g, '');
    const validPhone = /^[+()\-.\s\d]+$/.test(contact) && digits.length >= 7 && digits.length <= 15;
    if (!validEmail && !validPhone) form.elements.contact.setCustomValidity('Укажите email или телефон, включая код города или страны.');
    if (type === 'custom' && message.length < 10) form.elements.message.setCustomValidity('Расскажите немного подробнее: минимум 10 символов.');
    if (!form.reportValidity()) return;
    state.request = { type, name, contact, message, createdAt: new Date().toISOString(), items: type === 'cart' ? state.cart.map(i => ({ name: byId.get(i.id).name, price: byId.get(i.id).price, quantity: i.quantity })) : [], total: type === 'cart' ? total() : null };
    const saved = storage.set('request', state.request);
    $('.order-form-content').hidden = true; $('.order-success').hidden = false;
    $('.order-success h2').textContent = saved ? 'Задумка сохранена' : 'Заявка подготовлена';
    $('.order-success>p').textContent = saved ? 'Черновик заявки хранится в этом браузере. Отправка мастеру будет доступна после подключения сайта к серверу.' : 'Хранилище браузера недоступно. Скачайте текст заявки, чтобы сохранить его. Мастеру заявка не отправлена.';
    orderDialog.scrollTop = 0; $('#download-request').focus({ preventScroll: true });
  });
  $('#download-request').addEventListener('click', () => {
    const r = state.request; if (!r) return;
    const lines = ['ДУБОДАР — ЧЕРНОВИК ЗАЯВКИ', 'Демонстрационная заявка. Не отправлена мастеру.', '', `Имя: ${r.name}`, `Контакт: ${r.contact}`, `Тип: ${r.type === 'cart' ? 'Готовые изделия' : 'Индивидуальный заказ'}`, '', r.message];
    if (r.items.length) lines.push('', 'Изделия:', ...r.items.map(i => `${i.name} × ${i.quantity} — ${money(i.price * i.quantity)}`), '', `Стоимость изделий: ${money(r.total)}. Цены демонстрационные. Доставка не включена.`);
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'dubodar-zayavka.txt'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('#year').textContent = new Date().getFullYear(); updateCounts(); renderProducts();
})();
