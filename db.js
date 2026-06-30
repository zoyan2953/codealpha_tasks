const Database = require('better-sqlite3');

const db = new Database('store.db');

const defaultProducts = [
  {
    name: 'Classic Hoodie',
    description: 'Soft cotton hoodie for everyday wear.',
    price: 49.99,
    imageUrl: 'https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Minimal Sneakers',
    description: 'Clean and comfortable sneakers for all-day use.',
    price: 79.99,
    imageUrl: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Wireless Headphones',
    description: 'Rich sound and long battery life.',
    price: 99.99,
    imageUrl: 'https://images.unsplash.com/photo-1518441902117-f0f8b24d7f5f?auto=format&fit=crop&w=800&q=80'
  },
  {
    name: 'Smart Watch',
    description: 'Track your activity and stay connected.',
    price: 129.99,
    imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80'
  }
];

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      imageUrl TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY(userId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      orderId INTEGER NOT NULL,
      productId INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      FOREIGN KEY(orderId) REFERENCES orders(id),
      FOREIGN KEY(productId) REFERENCES products(id)
    );
  `);
}

function seedDatabase() {
  const count = db.prepare('SELECT COUNT(*) as count FROM products').get().count;
  if (count === 0) {
    const insertProduct = db.prepare('INSERT INTO products (name, description, price, imageUrl) VALUES (?, ?, ?, ?)');
    const insertMany = db.transaction((products) => {
      for (const product of products) {
        insertProduct.run(product.name, product.description, product.price, product.imageUrl);
      }
    });
    insertMany(defaultProducts);
  }
}

module.exports = { db, initDatabase, seedDatabase };
