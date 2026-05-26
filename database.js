const sqlite3 = require("sqlite3").verbose();

const db = new sqlite3.Database("./evoir.db", (err) => {
  if (err) {
    console.log("DATABASE ERROR:", err);
  } else {
    console.log("SQLITE CONNECTED");
  }
});

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE,
      name TEXT,
      username TEXT UNIQUE,
      password TEXT,
      about TEXT DEFAULT 'Пользователь EVOIR',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chatId TEXT,
      senderId TEXT,
      senderName TEXT,
      text TEXT,
      time TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

module.exports = db;