import { useCallback, useEffect, useRef, useState } from "react";

export type LiveConnectionState = "idle" | "connecting" | "active" | "error";

export interface UseLiveLectureSessionOptions {
  lectureText: string;
  onUserTranscriptChunk: (chunk: string) => void;
  onAssistantTranscriptChunk: (chunk: string) => void;
  onTurnComplete: () => void;
  onBeforeStart?: () => void;
}

function downsampleTo16kHz(
  input: Float32Array,
  inputSampleRate: number
): Float32Array {
  if (inputSampleRate === 16000) return input;
  const ratio = inputSampleRate / 16000;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const srcIndex = i * ratio;
    const idx0 = Math.floor(srcIndex);
    const idx1 = Math.min(idx0 + 1, input.length - 1);
    const frac = srcIndex - idx0;
    result[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
  }
  return result;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(i * 2, int16, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64Pcm24ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export function useLiveLectureSession({
  lectureText,
  onUserTranscriptChunk,
  onAssistantTranscriptChunk,
  onTurnComplete,
  onBeforeStart,
}: UseLiveLectureSessionOptions) {
  const [connectionState, setConnectionState] =
    useState<LiveConnectionState>("idle");
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isAssistantSpeaking, setIsAssistantSpeaking] =
    useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState<string>("Charon");

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const isMutedRef = useRef<boolean>(false);
  const isReadyRef = useRef<boolean>(false);
  const lastLevelEmitRef = useRef<number>(0);

  const callbacksRef = useRef({
    onUserTranscriptChunk,
    onAssistantTranscriptChunk,
    onTurnComplete,
    onBeforeStart,
  });

  useEffect(() => {
    callbacksRef.current = {
      onUserTranscriptChunk,
      onAssistantTranscriptChunk,
      onTurnComplete,
      onBeforeStart,
    };
  }, [
    onUserTranscriptChunk,
    onAssistantTranscriptChunk,
    onTurnComplete,
    onBeforeStart,
  ]);

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsAssistantSpeaking(false);
  }, []);

  const cleanupResources = useCallback(() => {
    isReadyRef.current = false;
    stopPlaybackQueue();

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      }
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.onopen = null;
        wsRef.current.onmessage = null;
        wsRef.current.onerror = null;
        wsRef.current.onclose = null;
        if (
          wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING
        ) {
          wsRef.current.close();
        }
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }

    setMicLevel(0);
    setIsMuted(false);
    isMutedRef.current = false;
  }, [stopPlaybackQueue]);

  const playPcm24Chunk = useCallback((base64Data: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const samples = base64Pcm24ToFloat32(base64Data);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    setIsAssistantSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsAssistantSpeaking(false);
      }
    };

    source.start(startAt);
  }, []);

  const stopSession = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: "stop" }));
      } catch {
        // Ignore
      }
    }
    cleanupResources();
    setConnectionState("idle");
  }, [cleanupResources]);

  const startSession = useCallback(
    async (selectedVoice?: string) => {
      if (connectionState === "connecting" || connectionState === "active") {
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setLiveError(
          "Ihr Browser unterstützt keinen direkten Mikrofonzugriff für Liveunterhaltungen."
        );
        setConnectionState("error");
        return;
      }

      callbacksRef.current.onBeforeStart?.();
      cleanupResources();
      setLiveError(null);
      setConnectionState("connecting");

      const targetVoice = selectedVoice || voiceName;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;

        const inputCtx = new AudioContext({ sampleRate: 16000 });
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;

        if (inputCtx.state === "suspended") {
          await inputCtx.resume();
        }
        if (outputCtx.state === "suspended") {
          await outputCtx.resume();
        }

        const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(
          `${wsProto}//${window.location.host}/api/lecture/live-ws`
        );
        wsRef.current = ws;

        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        const silentGain = inputCtx.createGain();
        silentGain.gain.value = 0;

        processorRef.current = processor;
        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(inputCtx.destination);

        processor.onaudioprocess = (event) => {
          const activeWs = wsRef.current;
          if (
            !activeWs ||
            activeWs.readyState !== WebSocket.OPEN ||
            !isReadyRef.current
          ) {
            return;
          }

          if (isMutedRef.current) {
            setMicLevel(0);
            return;
          }

          const rawChannel = event.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < rawChannel.length; i++) {
            sumSq += rawChannel[i] * rawChannel[i];
          }
          const rms = Math.sqrt(sumSq / rawChannel.length);
          const now = performance.now();
          if (now - lastLevelEmitRef.current > 75) {
            lastLevelEmitRef.current = now;
            setMicLevel(Math.min(1, rms * 5));
          }

          const resampled = downsampleTo16kHz(rawChannel, inputCtx.sampleRate);
          const base64Audio = float32ToPcm16Base64(resampled);
          activeWs.send(JSON.stringify({ type: "audio", data: base64Audio }));
        };

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: "start",
              lectureText,
              voiceName: targetVoice,
            })
          );
        };

        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data as string) as {
              type?: string;
              data?: string;
              text?: string;
              error?: string;
            };

            switch (payload.type) {
              case "ready":
                isReadyRef.current = true;
                setConnectionState("active");
                break;
              case "audio":
                if (payload.data) {
                  playPcm24Chunk(payload.data);
                }
                break;
              case "inputTranscript":
                if (payload.text) {
                  callbacksRef.current.onUserTranscriptChunk(payload.text);
                }
                break;
              case "outputTranscript":
                if (payload.text) {
                  callbacksRef.current.onAssistantTranscriptChunk(payload.text);
                }
                break;
              case "interrupted":
                stopPlaybackQueue();
                callbacksRef.current.onTurnComplete();
                break;
              case "turnComplete":
                callbacksRef.current.onTurnComplete();
                break;
              case "error":
                setLiveError(
                  payload.error ||
                    "Die Liveunterhaltung wurde unerwartet unterbrochen."
                );
                cleanupResources();
                setConnectionState("error");
                break;
              case "closed":
                cleanupResources();
                setConnectionState("idle");
                break;
            }
          } catch {
            // Ignore malformed socket messages
          }
        };

        ws.onerror = () => {
          setLiveError(
            "WebSocket-Verbindung zur Liveunterhaltung fehlgeschlagen."
          );
          cleanupResources();
          setConnectionState("error");
        };

        ws.onclose = () => {
          if (isReadyRef.current) {
            cleanupResources();
            setConnectionState("idle");
          }
        };
      } catch (err: unknown) {
        const message =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Mikrofonzugriff wurde verweigert. Bitte erlauben Sie das Mikrofon in den Browser-Einstellungen."
            : err instanceof Error
            ? err.message
            : "Mikrofon oder Live-Session konnte nicht gestartet werden.";
        setLiveError(message);
        cleanupResources();
        setConnectionState("error");
      }
    },
    [
      cleanupResources,
      connectionState,
      lectureText,
      playPcm24Chunk,
      stopPlaybackQueue,
      voiceName,
    ]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (next) setMicLevel(0);
      return next;
    });
  }, []);

  const sendLiveText = useCallback((text: string) => {
    const cleaned = text.trim();
    if (
      !cleaned ||
      !wsRef.current ||
      wsRef.current.readyState !== WebSocket.OPEN ||
      !isReadyRef.current
    ) {
      return false;
    }
    wsRef.current.send(JSON.stringify({ type: "text", text: cleaned }));
    return true;
  }, []);

  useEffect(() => {
    return () => {
      cleanupResources();
    };
  }, [cleanupResources]);

  return {
    connectionState,
    isMuted,
    isAssistantSpeaking,
    micLevel,
    liveError,
    voiceName,
    setVoiceName,
    startSession,
    stopSession,
    toggleMute,
    sendLiveText,
    clearLiveError: () => setLiveError(null),
  };
}
