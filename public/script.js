const productGrid = document.getElementById('productGrid');
const cartList = document.getElementById('cartList');
const cartTotal = document.getElementById('cartTotal');
const orderList = document.getElementById('orderList');
const userGreeting = document.getElementById('userGreeting');
const logoutBtn = document.getElementById('logoutBtn');
const checkoutBtn = document.getElementById('checkoutBtn');
const registerForm = document.getElementById('registerForm');
const loginForm = document.getElementById('loginForm');
const template = document.getElementById('productCardTemplate');

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Request failed');
  }
  return data;
}

async function loadProducts() {
  const products = await request('/api/products');
  productGrid.innerHTML = '';

  products.forEach((product) => {
    const card = template.content.cloneNode(true);
    const article = card.querySelector('.product-card');
    const image = card.querySelector('img');
    const title = card.querySelector('h3');
    const price = card.querySelector('.price');
    const description = card.querySelector('.description');
    const detailsLink = card.querySelector('.details-link');
    const addBtn = card.querySelector('.add-btn');

    image.src = product.imageUrl;
    image.alt = product.name;
    title.textContent = product.name;
    price.textContent = `$${product.price.toFixed(2)}`;
    description.textContent = product.description;
    detailsLink.href = `/product.html?id=${product.id}`;
    addBtn.addEventListener('click', async () => {
      await request('/api/cart', {
        method: 'POST',
        body: { productId: product.id, quantity: 1 }
      });
      loadCart();
    });

    productGrid.appendChild(article);
  });
}

async function loadCart() {
  const cart = await request('/api/cart');
  cartList.innerHTML = '';
  cartTotal.textContent = `Total: $${cart.total.toFixed(2)}`;

  if (!cart.items.length) {
    cartList.innerHTML = '<p class="muted">Your cart is empty.</p>';
    return;
  }

  cart.items.forEach((item) => {
    const element = document.createElement('div');
    element.className = 'cart-item';
    element.innerHTML = `
      <div>
        <strong>${item.product.name}</strong>
        <p class="muted">$${item.product.price.toFixed(2)} each</p>
      </div>
      <div class="cart-item-controls">
        <input type="number" min="1" value="${item.quantity}" />
        <button class="secondary">Remove</button>
      </div>
    `;

    const quantityInput = element.querySelector('input');
    const removeButton = element.querySelector('button');

    quantityInput.addEventListener('change', async () => {
      await request(`/api/cart/${item.productId}`, {
        method: 'PATCH',
        body: { quantity: Number(quantityInput.value) }
      });
      loadCart();
    });

    removeButton.addEventListener('click', async () => {
      await request(`/api/cart/${item.productId}`, { method: 'DELETE' });
      loadCart();
    });

    cartList.appendChild(element);
  });
}

async function loadSession() {
  const result = await request('/api/me');
  userGreeting.textContent = result.user ? `Welcome, ${result.user.name}` : 'Guest';
  if (result.user) {
    loadOrders();
  } else {
    orderList.innerHTML = '<p class="muted">Log in to see your orders.</p>';
  }
}

async function loadOrders() {
  try {
    const orders = await request('/api/orders');
    orderList.innerHTML = '';
    if (!orders.length) {
      orderList.innerHTML = '<p class="muted">No orders yet.</p>';
      return;
    }

    orders.forEach((order) => {
      const card = document.createElement('div');
      card.className = 'order-card';
      card.innerHTML = `
        <div>
          <strong>Order #${order.id}</strong>
          <p class="muted">${order.status} - ${new Date(order.createdAt).toLocaleString()}</p>
          <p>${order.items.length} item(s)</p>
        </div>
        <strong>$${Number(order.total).toFixed(2)}</strong>
      `;
      orderList.appendChild(card);
    });
  } catch (error) {
    orderList.innerHTML = '<p class="muted">Log in to see your orders.</p>';
  }
}

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(registerForm);
  await request('/api/register', {
    method: 'POST',
    body: {
      name: formData.get('name'),
      email: formData.get('email'),
      password: formData.get('password')
    }
  });
  registerForm.reset();
  await loadSession();
  await loadOrders();
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  await request('/api/login', {
    method: 'POST',
    body: {
      email: formData.get('email'),
      password: formData.get('password')
    }
  });
  loginForm.reset();
  await loadSession();
  await loadOrders();
});

logoutBtn.addEventListener('click', async () => {
  await request('/api/logout', { method: 'POST' });
  await loadSession();
});

checkoutBtn.addEventListener('click', async () => {
  try {
    await request('/api/orders', { method: 'POST' });
    await loadCart();
    await loadOrders();
    alert('Order placed successfully');
  } catch (error) {
    alert(error.message);
  }
});

(async function init() {
  await Promise.all([loadProducts(), loadCart(), loadSession()]);
})();
