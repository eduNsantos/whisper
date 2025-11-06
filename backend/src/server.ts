import express from 'express';
import http from 'http';
import AudioController from './controllers/AudioController.js';
import { initSocket } from './socket.js';

const app = express();
const server = http.createServer(app);

app.use(express.json());


initSocket(server);

// Rota HTTP normal
app.get('/', AudioController.index);

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
});
