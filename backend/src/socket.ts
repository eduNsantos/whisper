import { Server } from 'socket.io';
import http from 'http';
import { PassThrough } from 'stream';
import path from 'path';
import fs from 'fs';


let io: Server | null = null;

/**
 * Inicializa o Socket.IO e retorna a instância
 */
export const initSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: { origin: '*' } // ajuste o domínio conforme necessário
  });

  io.on('connection', (socket) => {
    console.log(`🟢 Cliente conectado: ${socket.id}`);

    // Cria um stream temporário para o áudio
    const audioStream = new PassThrough();
    const outputFile = path.resolve(`./uploads/audio-${socket.id}.webm`);
    const writeStream = fs.createWriteStream(outputFile);

    audioStream.pipe(writeStream);

    // Recebe chunks do cliente e adiciona ao stream
    socket.on('audio_chunk', (chunk: ArrayBuffer) => {
      const buffer = Buffer.from(chunk);
      audioStream.write(buffer);

      // Aqui você pode enviar o buffer para o Whisper / API de transcrição
      // Exemplo: processar o chunk em tempo real
      // const texto = whisperLive.processChunk(buffer);
    //   socket.emit('transcricao_parcial', texto);
    });

    socket.on('disconnect', () => {
      console.log(`🔴 Cliente desconectado: ${socket.id}`);
      audioStream.end();
    });
  });

  console.log('⚡ Socket.IO inicializado!');
  return io;
};

/**
 * Retorna a instância atual do Socket.IO (caso já tenha sido inicializada)
 */
export const getIO = (): Server => {
  if (!io) throw new Error('Socket.IO ainda não foi inicializado.');
  return io;
};
