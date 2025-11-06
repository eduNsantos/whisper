import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import './App.css';

function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [text, setText] = useState('');

  useEffect(() => {
    const socket = io('http://localhost:5000', {
      transports: ['websocket'],
    });

    socket.on('connect', () => {
      console.log('✅ Conectado ao servidor Socket.IO');
      setSocketConnected(true);
    });

    socket.on('transcription_result', (msg) => {
      console.log('📝 Transcrição:', msg.text);

      setText(prev => prev += msg.text);
    });

    socket.on('transcription_error', (err) => {
      console.error('❌ Erro:', err.error);
    });

    socket.onAny((event, data) => {
  console.log('📡 Evento recebido:', event, data);
});

    socket.on('disconnect', () => {
      console.log('❌ Desconectado do servidor Socket.IO');
      setSocketConnected(false);
    });

    socketRef.current = socket;
    return () => socket.disconnect();
  }, []);

  const startRecording = async () => {
    const audioCtx = new AudioContext({ sampleRate: 16000 });
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = audioCtx.createMediaStreamSource(stream);

    const processor = audioCtx.createScriptProcessor(4096, 1, 1);
    source.connect(processor);
    processor.connect(audioCtx.destination);

    processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcm16 = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        pcm16[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7fff;
      }
      if (socketRef.current?.connected) {
        socketRef.current.emit('audio_chunk', pcm16.buffer);
      }
    };

    mediaRecorderRef.current = processor as any;
    audioCtxRef.current = audioCtx;
    setIsRecording(true);
    console.log("🎤 Capturando e enviando PCM em tempo real...");
  };

  const stopRecording = () => {
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
    }
    setIsRecording(false);
    console.log("⏹️ Gravação parada");
  };
  return (
    <div className="App">
      <h1>🎧 Transcrição em tempo real</h1>
      <p>Status do Socket: {socketConnected ? '🟢 Conectado' : '🔴 Desconectado'}</p>

      {!isRecording ? (
        <button onClick={startRecording}>🎙️ Iniciar Gravação</button>
      ) : (
        <button onClick={stopRecording}>⏹️ Parar</button>
      )}

      <div>
        Transcricão<br/>

        <textarea value={text}/>
      </div>
    </div>
  );
}

export default App;
