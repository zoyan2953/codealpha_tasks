const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const { db, initDatabase, seedDatabase } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

initDatabase();
seedDatabase();

app.use(express.json());
app.use(
  session({
    secret: 'simple-ecommerce-secret',
    resave: false,
    saveUninitialized: false
  })
);
app.use(express.static(path.join(__dirname, 'public')));

function getCart(sessionObject) {
  if (!sessionObject.cart) {
    sessionObject.cart = [];
  }
  return sessionObject.cart;
}

function getCartWithProductDetails(cartItems) {
  return cartItems.map((item) => {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId);
    return {
      productId: item.productId,
      quantity: item.quantity,
      product
    };
  }).filter((item) => item.product);
}

function ensureLoggedIn(request, response, next) {
  if (!request.session.userId) {
    return response.status(401).json({ message: 'Login required' });
  }
  next();
}

app.get('/api/products', (request, response) => {
  const products = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  response.json(products);
});

app.get('/api/products/:id', (request, response) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(request.params.id);
  if (!product) {
    return response.status(404).json({ message: 'Product not found' });
  }
  response.json(product);
});

app.post('/api/register', (request, response) => {
  const { name, email, password } = request.body;
  if (!name || !email || !password) {
    return response.status(400).json({ message: 'Name, email, and password are required' });
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingUser) {
    return response.status(400).json({ message: 'Email already registered' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)').run(name, email, passwordHash);
  request.session.userId = result.lastInsertRowid;
  request.session.userName = name;
  response.json({ id: result.lastInsertRowid, name, email });
});

app.post('/api/login', (request, response) => {
  const { email, password } = request.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return response.status(401).json({ message: 'Invalid email or password' });
  }

  request.session.userId = user.id;
  request.session.userName = user.name;
  response.json({ id: user.id, name: user.name, email: user.email });
});

app.post('/api/logout', (request, response) => {
  request.session.destroy(() => {
    response.json({ message: 'Logged out' });
  });
});

app.get('/api/me', (request, response) => {
  if (!request.session.userId) {
    return response.json({ user: null });
  }

  response.json({
    user: {
      id: request.session.userId,
      name: request.session.userName
    }
  });
});

app.get('/api/cart', (request, response) => {
  const cartItems = getCartWithProductDetails(getCart(request.session));
  const total = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  response.json({ items: cartItems, total });
});

app.post('/api/cart', (request, response) => {
  const { productId, quantity = 1 } = request.body;
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!product) {
    return response.status(404).json({ message: 'Product not found' });
  }

  const cart = getCart(request.session);
  const existingItem = cart.find((item) => item.productId === Number(productId));
  if (existingItem) {
    existingItem.quantity += Number(quantity);
  } else {
    cart.push({ productId: Number(productId), quantity: Number(quantity) });
  }

  response.json({ message: 'Added to cart', cart });
});

app.patch('/api/cart/:productId', (request, response) => {
  const productId = Number(request.params.productId);
  const { quantity } = request.body;
  const cart = getCart(request.session);
  const item = cart.find((cartItem) => cartItem.productId === productId);

  if (!item) {
    return response.status(404).json({ message: 'Cart item not found' });
  }

  if (quantity <= 0) {
    request.session.cart = cart.filter((cartItem) => cartItem.productId !== productId);
  } else {
    item.quantity = Number(quantity);
  }

  response.json({ message: 'Cart updated' });
});

app.delete('/api/cart/:productId', (request, response) => {
  const productId = Number(request.params.productId);
  request.session.cart = getCart(request.session).filter((item) => item.productId !== productId);
  response.json({ message: 'Item removed' });
});

app.post('/api/orders', ensureLoggedIn, (request, response) => {
  const cartItems = getCartWithProductDetails(getCart(request.session));
  if (!cartItems.length) {
    return response.status(400).json({ message: 'Cart is empty' });
  }

  const total = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const orderResult = db.prepare('INSERT INTO orders (userId, total, status, createdAt) VALUES (?, ?, ?, ?)').run(
    request.session.userId,
    total,
    'Processing',
    new Date().toISOString()
  );

  const orderId = orderResult.lastInsertRowid;
  const orderItemStatement = db.prepare('INSERT INTO order_items (orderId, productId, quantity, price) VALUES (?, ?, ?, ?)');
  const insertMany = db.transaction((items) => {
    for (const item of items) {
      orderItemStatement.run(orderId, item.product.id, item.quantity, item.product.price);
    }
  });
  insertMany(cartItems);

  request.session.cart = [];
  response.json({ message: 'Order placed successfully', orderId, total });
});

app.get('/api/orders', ensureLoggedIn, (request, response) => {
  const orders = db.prepare('SELECT * FROM orders WHERE userId = ? ORDER BY id DESC').all(request.session.userId);
  const orderItems = db.prepare('SELECT oi.*, p.name AS productName FROM order_items oi JOIN products p ON p.id = oi.productId WHERE oi.orderId = ?');

  response.json(
    orders.map((order) => ({
      ...order,
      items: orderItems.all(order.id)
    }))
  );
});

app.get('*', (request, response) => {
  response.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Simple e-commerce store running at http://localhost:${PORT}`);
});
