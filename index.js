const express = require("express");
const http = require("http");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const { Server } = require("socket.io");
const db = require("./database");

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },

  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() + "-" + file.originalname.replace(/\s+/g, "-");

    cb(null, uniqueName);
  }
});

const upload = multer({ storage });

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.get("/", (req, res) => {
  res.send("EVOIR SERVER WORKING");
});

app.post("/upload-avatar", upload.single("avatar"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Файл не загружен" });
  }

  const avatarUrl = `http://localhost:5000/uploads/${req.file.filename}`;

  res.json({
    success: true,
    avatarUrl
  });
});

app.post("/upload-chat-image", upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Файл не загружен" });
  }

  const imageUrl = `http://localhost:5000/uploads/${req.file.filename}`;

  res.json({
    success: true,
    imageUrl
  });
});

app.post("/upload-audio", upload.single("audio"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Аудиофайл не загружен" });
  }

  const audioUrl = `http://localhost:5000/uploads/${req.file.filename}`;

  res.json({
    success: true,
    audioUrl,
    fileName: req.file.originalname
  });
});

app.post("/upload-voice", upload.single("voice"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Голосовое сообщение не загружено" });
  }

  const voiceUrl = `http://localhost:5000/uploads/${req.file.filename}`;

  res.json({
    success: true,
    voiceUrl,
    fileName: req.file.originalname
  });
});

app.post("/send-code", (req, res) => {
  const { phone } = req.body;

  if (!phone) {
    return res.status(400).json({ error: "Введите номер телефона" });
  }

  console.log("SMS CODE FOR", phone, ": 1234");

  res.json({
    success: true,
    message: "Код отправлен",
    testCode: "1234"
  });
});

app.post("/check-phone", (req, res) => {
  const { phone } = req.body;

  db.get(
    `
    SELECT id, phone, name, username, about
    FROM users
    WHERE phone = ?
    `,
    [phone],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: "Ошибка базы данных" });
      }

      if (!user) {
        return res.json({ exists: false });
      }

      res.json({
        exists: true,
        user
      });
    }
  );
});

app.post("/register-phone", (req, res) => {
  const { phone, name, username, password } = req.body;

  if (!phone || !name || !username || !password) {
    return res.status(400).json({ error: "Заполните все поля" });
  }

  db.run(
    `
    INSERT INTO users
    (phone, name, username, password)
    VALUES (?, ?, ?, ?)
    `,
    [phone, name, username, password],
    function (err) {
      if (err) {
        console.log("REGISTER ERROR:", err.message);

        return res.status(400).json({
          error: "Телефон или username уже занят"
        });
      }

      res.json({
        id: this.lastID,
        phone,
        name,
        username,
        about: "Пользователь EVOIR"
      });
    }
  );
});

app.post("/login-phone", (req, res) => {
  const { phone, password } = req.body;

  if (!phone || !password) {
    return res.status(400).json({ error: "Введите телефон и пароль" });
  }

  db.get(
    `
    SELECT id, phone, name, username, about
    FROM users
    WHERE phone = ?
    AND password = ?
    `,
    [phone, password],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: "Ошибка базы данных" });
      }

      if (!user) {
        return res.status(401).json({
          error: "Неверный телефон или пароль"
        });
      }

      res.json(user);
    }
  );
});

app.get("/messages/:chatId", (req, res) => {
  const chatId = req.params.chatId;

  db.all(
    `
    SELECT *
    FROM messages
    WHERE chatId = ?
    ORDER BY id ASC
    `,
    [chatId],
    (err, rows) => {
      if (err) {
        console.log("GET MESSAGES ERROR:", err);

        return res.status(500).json({
          error: "Database error"
        });
      }

      res.json(rows);
    }
  );
});

io.on("connection", (socket) => {
  console.log("USER CONNECTED:", socket.id);

  socket.on("send_message", (data) => {
    const message = {
      id: data.id || Date.now(),
      chatId: data.chatId || "evoir",
      senderId: data.senderId || socket.id,
      senderName: data.senderName || "User",
      text: data.text || "",
      imageUrl: data.imageUrl || "",
      audioUrl: data.audioUrl || "",
      audioName: data.audioName || "",
      voiceUrl: data.voiceUrl || "",
      voiceDuration: data.voiceDuration || "",
      type: data.type || "text",
      time: data.time || new Date().toLocaleTimeString()
    };

    db.run(
      `
      INSERT INTO messages
      (chatId, senderId, senderName, text, time)
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        message.chatId,
        message.senderId,
        message.senderName,
        JSON.stringify({
          text: message.text,
          imageUrl: message.imageUrl,
          audioUrl: message.audioUrl,
          audioName: message.audioName,
          voiceUrl: message.voiceUrl,
          voiceDuration: message.voiceDuration,
          type: message.type
        }),
        message.time
      ],
      function (err) {
        if (err) {
          console.log("SAVE MESSAGE ERROR:", err);
          return;
        }

        message.databaseId = this.lastID;

        io.emit("receive_message", message);
      }
    );
  });

  socket.on("call_user", (data) => {
    console.log("CALL USER:", data);

    socket.broadcast.emit("incoming_call", {
      fromSocketId: socket.id,
      callerName: data.callerName || "EVOIR User",
      chatId: data.chatId || "evoir",
      callType: data.callType || "audio"
    });
  });

  socket.on("accept_call", (data) => {
    console.log("CALL ACCEPTED:", data);

    io.emit("call_accepted", {
      fromSocketId: socket.id,
      callId: data.callId || Date.now()
    });
  });

  socket.on("decline_call", (data) => {
    console.log("CALL DECLINED:", data);

    io.emit("call_declined", {
      fromSocketId: socket.id,
      reason: data.reason || "declined"
    });
  });

  socket.on("end_call", (data) => {
    console.log("CALL ENDED:", data);

    io.emit("call_ended", {
      fromSocketId: socket.id
    });
  });

  socket.on("disconnect", () => {
    console.log("USER DISCONNECTED:", socket.id);
  });
});

server.listen(5000, () => {
  console.log("SERVER STARTED ON http://localhost:5000");
});