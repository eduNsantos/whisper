import eventlet
eventlet.monkey_patch()

import numpy as np
import socketio
from faster_whisper import WhisperModel
import threading


sio = socketio.Server(cors_allowed_origins="*")
app = socketio.WSGIApp(sio)

print("🔍 Carregando modelo Whisper...")
model = WhisperModel("medium", device="cuda")  # use "cpu" se não tiver GPU
print("✅ Modelo carregado!")

# Guarda os áudios de cada cliente
audio_buffers = {}

def process_audio(sid):
    """Thread que processa o áudio acumulado a cada 5 segundos"""
    import time
    SEGMENTO_SEGUNDOS = 1
    SAMPLE_RATE = 16000
    TAMANHO_MINIMO = SAMPLE_RATE * SEGMENTO_SEGUNDOS  # 5 segundos de áudio

    while sid in audio_buffers:
        total_samples = sum(len(x) for x in audio_buffers[sid])
        if total_samples >= TAMANHO_MINIMO:
            print(f"🎧 Processando {total_samples / SAMPLE_RATE:.2f}s de áudio ({sid})")
            audio_data = np.concatenate(audio_buffers[sid])
            audio_buffers[sid].clear()

            try:
                segments, _ = model.transcribe(audio_data, beam_size=1, language="pt", task="transcribe")
                text = " ".join([seg.text for seg in segments]).strip()
                if text:
                    print(f"🗣️ {text}")
                    sio.emit("transcription_result", {"text": text}, to=sid)
                else:
                    print("⚠️ Nenhum texto detectado nesse trecho.")
            except Exception as e:
                print(f"❌ Erro no Whisper: {e}")
                sio.emit("transcription_error", {"error": str(e)}, to=sid)

        time.sleep(1)  # checa a cada 1s

@sio.event
def connect(sid, environ):
    print(f"🟢 Cliente conectado: {sid}")
    audio_buffers[sid] = []
    threading.Thread(target=process_audio, args=(sid,), daemon=True).start()

@sio.event
def audio_chunk(sid, data):
    try:
        audio_np = np.frombuffer(data, np.int16).astype(np.float32) / 32768.0
        if sid in audio_buffers:
            audio_buffers[sid].append(audio_np)
    except Exception as e:
        print(f"❌ Erro ao processar chunk: {e}")
        sio.emit("transcription_error", {"error": str(e)}, to=sid)

@sio.event
def disconnect(sid):
    print(f"🔴 Cliente desconectado: {sid}")
    if sid in audio_buffers:
        del audio_buffers[sid]

if __name__ == "__main__":
    import eventlet
    import eventlet.wsgi
    print("🚀 Servidor rodando em http://localhost:5000")
    eventlet.wsgi.server(eventlet.listen(("0.0.0.0", 5000)), app)
