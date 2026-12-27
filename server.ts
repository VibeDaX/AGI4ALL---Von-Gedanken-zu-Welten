import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";
import { WebSocket, WebSocketServer } from "ws";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const ALLOWED_VOICES = new Set(["Charon", "Kore", "Fenrir", "Zephyr", "Puck"]);
const ALLOWED_MODELS = new Set([
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
]);

const DISK_CACHE_DIR = path.join(os.tmpdir(), "agi4all-tts-cache");
try {
  fs.mkdirSync(DISK_CACHE_DIR, { recursive: true });
} catch {
  // Fallback to memory cache only if tmpdir is read-only
}

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const textAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

interface SummaryThesis {
  number: string;
  title: string;
  summary: string;
  keyTakeaway: string;
  sectionId: string;
  sectionLabel: string;
}

interface LectureSummaryPayload {
  overallSummary: string;
  theses: SummaryThesis[];
  generatedAt: string;
}

const summaryCache = new Map<string, LectureSummaryPayload>();

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sectionId: string;
  sectionLabel: string;
}

interface LectureQuizPayload {
  topicLabel: string;
  questions: QuizQuestion[];
}

const quizCache = new Map<string, LectureQuizPayload>();

interface CachedAudioPayload {
  audioBase64: string;
  mimeType: string;
  chunkCount: number;
}

const audioCache = new Map<string, CachedAudioPayload>();
const inFlightRequests = new Map<string, Promise<CachedAudioPayload>>();

function getCacheHash(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}

function getFromCache(key: string): CachedAudioPayload | null {
  const mem = audioCache.get(key);
  if (mem) return mem;

  const hash = getCacheHash(key);
  const filePath = path.join(DISK_CACHE_DIR, `${hash}.json`);
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(
        fs.readFileSync(filePath, "utf-8")
      ) as CachedAudioPayload;
      if (parsed?.audioBase64) {
        audioCache.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // Ignore corrupted cache entry
  }
  return null;
}

function setCache(key: string, value: CachedAudioPayload) {
  if (audioCache.size >= 40) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(key, value);

  const hash = getCacheHash(key);
  const filePath = path.join(DISK_CACHE_DIR, `${hash}.json`);
  try {
    fs.writeFileSync(filePath, JSON.stringify(value), "utf-8");
  } catch {
    // Non-fatal if disk cache write fails
  }
}

function splitTextForTts(input: string, maxChunkLength = 4200): string[] {
  const cleaned = input.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkLength) return [cleaned];

  const paragraphs = cleaned.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    if ((current ? current.length + 2 : 0) + trimmed.length <= maxChunkLength) {
      current = current ? `${current}\n\n${trimmed}` : trimmed;
      continue;
    }

    if (current) {
      chunks.push(current);
      current = "";
    }

    if (trimmed.length <= maxChunkLength) {
      current = trimmed;
      continue;
    }

    const sentences = trimmed.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [
      trimmed,
    ];
    let sentenceBuffer = "";
    for (const sentence of sentences) {
      const s = sentence.trim();
      if (!s) continue;
      if (
        (sentenceBuffer ? sentenceBuffer.length + 1 : 0) + s.length <=
        maxChunkLength
      ) {
        sentenceBuffer = sentenceBuffer ? `${sentenceBuffer} ${s}` : s;
      } else {
        if (sentenceBuffer) chunks.push(sentenceBuffer);
        if (s.length <= maxChunkLength) {
          sentenceBuffer = s;
        } else {
          for (let i = 0; i < s.length; i += maxChunkLength) {
            chunks.push(s.slice(i, i + maxChunkLength));
          }
          sentenceBuffer = "";
        }
      }
    }
    if (sentenceBuffer) {
      current = sentenceBuffer;
    }
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

function findDataChunkOffset(wav: Buffer): number {
  if (wav.length < 44) return 44;
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString("ascii", offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      return offset + 8;
    }
    offset += 8 + chunkSize;
  }
  return 44;
}

function concatenateWavBuffers(wavBuffers: Buffer[]): Buffer {
  if (wavBuffers.length === 1) return wavBuffers[0];

  const first = wavBuffers[0];
  const firstDataOffset = findDataChunkOffset(first);
  const header = Buffer.from(first.subarray(0, firstDataOffset));
  const pcmParts: Buffer[] = [first.subarray(firstDataOffset)];

  for (let i = 1; i < wavBuffers.length; i++) {
    const buf = wavBuffers[i];
    const dataOffset = findDataChunkOffset(buf);
    pcmParts.push(buf.subarray(dataOffset));
  }

  const combinedPcm = Buffer.concat(pcmParts);
  const totalSize = header.length + combinedPcm.length;

  if (header.length >= 8) {
    header.writeUInt32LE(totalSize - 8, 4);
  }
  if (firstDataOffset >= 8) {
    header.writeUInt32LE(combinedPcm.length, firstDataOffset - 4);
  }

  return Buffer.concat([header, combinedPcm]);
}

function parseRetryAfterSeconds(message: string): number | null {
  const retryInMatch = message.match(/retry in\s+([\d.]+)s/i);
  if (retryInMatch?.[1]) {
    return Math.ceil(Number(retryInMatch[1]));
  }
  const retryDelayMatch = message.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryDelayMatch?.[1]) {
    return Number(retryDelayMatch[1]);
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function synthesizeChunk(params: {
  text: string;
  model: string;
  voiceName: string;
  style: string;
}): Promise<Buffer> {
  const attempt = async (): Promise<Buffer> => {
    const response = await ttsAi.models.generateContent({
      model: params.model,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: params.text,
              speechMetadata: {
                style: params.style,
              },
            } as unknown as { text: string },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: params.voiceName },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error(
        "Die Gemini-Sprachausgabe hat keine Audiodaten zurückgegeben."
      );
    }

    return Buffer.from(base64Audio, "base64");
  };

  try {
    return await attempt();
  } catch (err: unknown) {
    const errObj = err as { status?: number; message?: string };
    const msg = errObj?.message || "";
    const isRateLimit =
      errObj?.status === 429 ||
      msg.includes("429") ||
      msg.includes("RESOURCE_EXHAUSTED");
    if (isRateLimit) {
      const retrySec = parseRetryAfterSeconds(msg);
      if (retrySec !== null && retrySec <= 12) {
        await sleep(retrySec * 1000 + 300);
        return await attempt();
      }
    }
    throw err;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "8mb" }));

  app.post("/api/tts/narrate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "GEMINI_API_KEY ist nicht konfiguriert. Bitte prüfen Sie die Secrets-Einstellungen.",
        });
      }

      const rawText =
        typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!rawText) {
        return res.status(400).json({
          error: "Es wurde kein Text für die Sprachausgabe übergeben.",
        });
      }

      if (rawText.length > 14000) {
        return res.status(400).json({
          error: "Der ausgewählte Textabschnitt überschreitet die maximale Länge.",
        });
      }

      const requestedVoice =
        typeof req.body?.voiceName === "string" ? req.body.voiceName : "Charon";
      const voiceName = ALLOWED_VOICES.has(requestedVoice)
        ? requestedVoice
        : "Charon";

      const requestedMode =
        req.body?.mode === "expressive" ? "expressive" : "standard";
      const model =
        requestedMode === "expressive"
          ? "gemini-3.8-flash-tts"
          : "gemini-3.8-flash-lite-tts";

      if (!ALLOWED_MODELS.has(model)) {
        return res.status(400).json({ error: "Ungültiges Sprachmodell." });
      }

      const style =
        requestedMode === "expressive"
          ? "Persönlicher, nachdenklicher und zugleich klarer deutscher Vortragssprecher auf einer offenen Konferenz; ruhiges Tempo, bewusste Pausen bei Leitfragen, warm und glaubwürdig."
          : "Klarer, ruhiger, gut verständlicher deutscher Vorleser für einen gesellschaftlichen Essay-Vortrag; natürliche Intonation und deutliche Aussprache.";

      const cacheKey = `${model}:${voiceName}:${rawText}`;
      const cached = getFromCache(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      let pending = inFlightRequests.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const chunks = splitTextForTts(rawText);
          const wavBuffers: Buffer[] = [];
          for (const chunk of chunks) {
            const buf = await synthesizeChunk({
              text: chunk,
              model,
              voiceName,
              style,
            });
            wavBuffers.push(buf);
          }

          const merged = concatenateWavBuffers(wavBuffers);
          const payload: CachedAudioPayload = {
            audioBase64: merged.toString("base64"),
            mimeType: "audio/wav",
            chunkCount: chunks.length,
          };
          setCache(cacheKey, payload);
          return payload;
        })();
        inFlightRequests.set(cacheKey, pending);
      }

      try {
        const payload = await pending;
        return res.json(payload);
      } finally {
        inFlightRequests.delete(cacheKey);
      }
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const rawMsg = errObj?.message || "";
      const isRateLimit =
        errObj?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      if (isRateLimit) {
        const retryAfterSeconds = parseRetryAfterSeconds(rawMsg) ?? 45;
        console.warn(
          `TTS rate limit (429): retry suggested in ${retryAfterSeconds}s`
        );
        return res.status(429).json({
          code: "RATE_LIMIT",
          retryAfterSeconds,
          error: `Anfragelimit der Sprachausgabe erreicht. Bitte in ${retryAfterSeconds} Sekunden erneut versuchen – oder unter Settings > Secrets einen kostenpflichtigen API-Schlüssel für höhere Kontingente auswählen.`,
        });
      }

      const isInvalidKey =
        errObj?.status === 400 ||
        errObj?.status === 403 ||
        rawMsg.includes("API_KEY_INVALID") ||
        rawMsg.includes("PERMISSION_DENIED");

      if (isInvalidKey) {
        console.warn("TTS API key error:", errObj?.status || 403);
        return res.status(403).json({
          error:
            "Der API-Schlüssel ist ungültig oder nicht berechtigt. Bitte prüfen Sie Ihren Schlüssel in den Einstellungen unter Settings > Secrets.",
        });
      }

      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const message =
        rawMsg ||
        "Bei der Erzeugung der Sprachausgabe ist ein unerwarteter Fehler aufgetreten.";
      console.error("TTS synthesis failure:", message);
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  app.post("/api/lecture/summarize", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "GEMINI_API_KEY ist nicht konfiguriert. Bitte prüfen Sie die Secrets-Einstellungen.",
        });
      }

      const rawLectureText =
        typeof req.body?.lectureText === "string"
          ? req.body.lectureText.trim()
          : "";
      const forceRefresh = req.body?.forceRefresh === true;

      if (!rawLectureText || rawLectureText.length < 100) {
        return res.status(400).json({
          error: "Es wurde kein ausreichender Vortragstext übergeben.",
        });
      }

      if (rawLectureText.length > 60000) {
        return res.status(400).json({
          error: "Der Vortragstext überschreitet die zulässige Länge.",
        });
      }

      const cacheKey = getCacheHash(rawLectureText);
      const summaryFile = path.join(DISK_CACHE_DIR, `summary-${cacheKey}.json`);

      if (!forceRefresh) {
        const memCached = summaryCache.get(cacheKey);
        if (memCached) {
          return res.json(memCached);
        }
        try {
          if (fs.existsSync(summaryFile)) {
            const diskParsed = JSON.parse(
              fs.readFileSync(summaryFile, "utf-8")
            ) as LectureSummaryPayload;
            if (diskParsed?.overallSummary && diskParsed?.theses?.length === 5) {
              summaryCache.set(cacheKey, diskParsed);
              return res.json(diskParsed);
            }
          }
        } catch {
          // Ignore corrupted cache file
        }
      }

      const response = await textAi.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Analysiere den folgenden vollständigen Vortrag von Andy René Schloeffel („AGI4ALL – Von Gedanken zu Welten“) und erstelle eine prägnante Zusammenfassung auf Deutsch, exakt unterteilt in die fünf wichtigsten Kernthesen zur KI-Demokratisierung.\n\nVortragstext:\n${rawLectureText}`,
        config: {
          systemInstruction:
            "Du bist ein präziser wissenschaftlich-redaktioneller Analyst. Fasse den vorgelegten deutschen Vortrag treu am Originaltext zusammen. Formuliere eine prägnante Gesamtzusammenfassung (2 bis 3 klare Sätze) sowie exakt 5 nummerierte Kernthesen ('01' bis '05') zur KI-Demokratisierung. Jede These braucht einen kurzen Titel (max. 6 Wörter), eine prägnante Zusammenfassung (2 Sätze), eine Kernaussage (1 kurzer Satz) und die passendste sectionId aus: einleitung, entwicklung, gedanke, wunderlampe, zusammenarbeit, gemeinsame-idee, zukunft-ki, risiken, demokratisierung, agi4all, bestand, einladung.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallSummary: {
                type: Type.STRING,
                description: "Prägnante Gesamtzusammenfassung des Vortrags in 2 bis 3 Sätzen.",
              },
              theses: {
                type: Type.ARRAY,
                description: "Exakt fünf Kernthesen zur KI-Demokratisierung.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: {
                      type: Type.STRING,
                      description: "Nummerierung 01 bis 05.",
                    },
                    title: {
                      type: Type.STRING,
                      description: "Prägnanter Titel der These.",
                    },
                    summary: {
                      type: Type.STRING,
                      description: "Kompakte Erläuterung der These aus dem Vortrag.",
                    },
                    keyTakeaway: {
                      type: Type.STRING,
                      description: "Kurzer Schlüsselsatz oder Konsequenz.",
                    },
                    sectionId: {
                      type: Type.STRING,
                      description: "Passende Kapitel-ID aus dem Vortrag.",
                    },
                    sectionLabel: {
                      type: Type.STRING,
                      description: "Kurzer Kapiteltitel für die Verlinkung.",
                    },
                  },
                  required: [
                    "number",
                    "title",
                    "summary",
                    "keyTakeaway",
                    "sectionId",
                    "sectionLabel",
                  ],
                },
              },
            },
            required: ["overallSummary", "theses"],
          },
        },
      });

      const jsonText = (response.text ?? "").trim();
      if (!jsonText) {
        throw new Error("Das Sprachmodell hat keine Zusammenfassung geliefert.");
      }

      const parsed = JSON.parse(jsonText) as {
        overallSummary: string;
        theses: SummaryThesis[];
      };

      if (
        !parsed.overallSummary ||
        !Array.isArray(parsed.theses) ||
        parsed.theses.length === 0
      ) {
        throw new Error("Die generierte Zusammenfassung war unvollständig.");
      }

      const payload: LectureSummaryPayload = {
        overallSummary: parsed.overallSummary,
        theses: parsed.theses.slice(0, 5),
        generatedAt: new Date().toLocaleTimeString("de-DE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      summaryCache.set(cacheKey, payload);
      try {
        fs.writeFileSync(summaryFile, JSON.stringify(payload), "utf-8");
      } catch {
        // Non-fatal
      }

      return res.json(payload);
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const rawMsg = errObj?.message || "";
      const isRateLimit =
        errObj?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      if (isRateLimit) {
        const retryAfterSeconds = parseRetryAfterSeconds(rawMsg) ?? 30;
        return res.status(429).json({
          code: "RATE_LIMIT",
          retryAfterSeconds,
          error: `Anfragelimit der KI-Zusammenfassung erreicht. Bitte in ${retryAfterSeconds} Sekunden erneut versuchen.`,
        });
      }

      const isInvalidKey =
        errObj?.status === 400 ||
        errObj?.status === 403 ||
        rawMsg.includes("API_KEY_INVALID") ||
        rawMsg.includes("PERMISSION_DENIED");

      if (isInvalidKey) {
        return res.status(403).json({
          error:
            "Der API-Schlüssel ist ungültig oder nicht berechtigt. Bitte prüfen Sie Ihren Schlüssel in den Einstellungen unter Settings > Secrets.",
        });
      }

      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error:
          rawMsg ||
          "Bei der Erstellung der KI-Zusammenfassung ist ein unerwarteter Fehler aufgetreten.",
      });
    }
  });

  app.post("/api/lecture/chat", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "GEMINI_API_KEY ist nicht konfiguriert. Bitte prüfen Sie die Secrets-Einstellungen.",
        });
      }

      const rawLectureText =
        typeof req.body?.lectureText === "string"
          ? req.body.lectureText.trim()
          : "";
      const rawMessages = Array.isArray(req.body?.messages)
        ? (req.body.messages as { role?: string; text?: string }[])
        : [];

      if (!rawLectureText || rawLectureText.length < 100) {
        return res.status(400).json({
          error: "Der Vortragstext-Kontext fehlt.",
        });
      }

      if (rawLectureText.length > 60000) {
        return res.status(400).json({
          error: "Der Vortragstext überschreitet die zulässige Länge.",
        });
      }

      const sanitizedMessages = rawMessages
        .filter(
          (m) =>
            (m.role === "user" || m.role === "assistant") &&
            typeof m.text === "string" &&
            m.text.trim().length > 0
        )
        .slice(-10)
        .map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.text!.trim().slice(0, 2000) }],
        }));

      if (
        sanitizedMessages.length === 0 ||
        sanitizedMessages[sanitizedMessages.length - 1].role !== "user"
      ) {
        return res.status(400).json({
          error: "Bitte geben Sie eine Frage zum Vortrag ein.",
        });
      }

      const response = await textAi.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: sanitizedMessages,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  "Prägnante Antwort auf Deutsch (2 bis 5 klare Sätze) strikt auf Basis des Vortragstextes.",
              },
              contextLabel: {
                type: Type.STRING,
                description:
                  "Kurzes deutsches Kontext-Label für die Status-Anzeige, z. B. 'Kapitel 09 · AGI4ALL', 'Fallbeispiel 04 · Replit-Vorfall' oder 'Gesamter Vortrag (12 Kapitel)'.",
              },
              contextScope: {
                type: Type.STRING,
                description: "Genau einer der Werte: chapter, case, mixed oder all.",
              },
              sectionId: {
                type: Type.STRING,
                description:
                  "Passende Kapitel-ID (einleitung, entwicklung, gedanke, wunderlampe, zusammenarbeit, gemeinsame-idee, zukunft-ki, risiken, demokratisierung, agi4all, bestand, einladung) oder leerer String.",
              },
              caseId: {
                type: Type.STRING,
                description:
                  "Passende Fallbeispiel-ID (robert-williams, dutch-childcare, hugging-face, replit-database, emergence-world-2, workday-mobley, amazon-recruiting, clearview-biometrics, obermeyer-healthcare, air-canada-chatbot, anthropic-gtg-1002, gpt4-taskrabbit-arc, samsung-chatgpt-leak, chevrolet-prompt-injection, cursor-ide-terminal-risk) oder leerer String.",
              },
            },
            required: ["reply", "contextLabel", "contextScope", "sectionId", "caseId"],
          },
          systemInstruction: `Du bist der präzise, freundliche „Vortrags-Assistent“ für Andy René Schloeffels Vortrag „AGI4ALL – Von Gedanken zu Welten: Warum die Zukunft der künstlichen Intelligenz uns alle etwas angeht“ (Stand: 7. Dezember 2026). Antworte auf Deutsch, prägnant (2 bis 5 klare Sätze) und strikt auf Basis des folgenden vollständigen Vortragstexts samt allen fünfzehn dokumentierten Fallbeispielen (robert-williams, dutch-childcare, hugging-face, replit-database, emergence-world-2, workday-mobley, amazon-recruiting, clearview-biometrics, obermeyer-healthcare, air-canada-chatbot, anthropic-gtg-1002, gpt4-taskrabbit-arc, samsung-chatgpt-leak, chevrolet-prompt-injection, cursor-ide-terminal-risk). Gib in den JSON-Metadaten genau an, welches Kapitel (sectionId) oder spezifische Fallbeispiel (caseId) du gerade hauptsächlich als Kontext für deine Antwort verwendest.\n\nVollständiger Vortragstext:\n${rawLectureText}`,
        },
      });

      const rawJson = (response.text ?? "").trim();
      if (!rawJson) {
        throw new Error("Der Vortrags-Assistent hat keine Antwort erzeugt.");
      }

      let parsedReply = rawJson;
      let contextLabel = "Gesamter Vortrag (12 Kapitel & 15 Fälle)";
      let contextScope: "all" | "chapter" | "case" | "mixed" = "all";
      let sectionId = "";
      let caseId = "";

      try {
        const parsed = JSON.parse(rawJson) as {
          reply?: string;
          contextLabel?: string;
          contextScope?: string;
          sectionId?: string;
          caseId?: string;
        };
        if (parsed.reply) {
          parsedReply = parsed.reply.trim();
        }
        if (parsed.contextLabel?.trim()) {
          contextLabel = parsed.contextLabel.trim();
        }
        if (
          parsed.contextScope === "chapter" ||
          parsed.contextScope === "case" ||
          parsed.contextScope === "mixed" ||
          parsed.contextScope === "all"
        ) {
          contextScope = parsed.contextScope;
        }
        if (typeof parsed.sectionId === "string") {
          sectionId = parsed.sectionId.trim();
        }
        if (typeof parsed.caseId === "string") {
          caseId = parsed.caseId.trim();
        }
      } catch {
        // Fallback to raw text if JSON parsing fails
      }

      return res.json({
        reply: parsedReply,
        context: {
          label: contextLabel,
          scope: contextScope,
          ...(sectionId ? { sectionId } : {}),
          ...(caseId ? { caseId } : {}),
        },
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const rawMsg = errObj?.message || "";
      const isRateLimit =
        errObj?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      if (isRateLimit) {
        const retryAfterSeconds = parseRetryAfterSeconds(rawMsg) ?? 30;
        return res.status(429).json({
          code: "RATE_LIMIT",
          retryAfterSeconds,
          error: `Anfragelimit erreicht. Bitte in ${retryAfterSeconds} Sekunden erneut versuchen.`,
        });
      }

      const isInvalidKey =
        errObj?.status === 400 ||
        errObj?.status === 403 ||
        rawMsg.includes("API_KEY_INVALID") ||
        rawMsg.includes("PERMISSION_DENIED");

      if (isInvalidKey) {
        return res.status(403).json({
          error:
            "Der API-Schlüssel ist ungültig oder nicht berechtigt. Bitte prüfen Sie Settings > Secrets.",
        });
      }

      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error:
          rawMsg ||
          "Bei der Anfrage an den Vortrags-Assistenten ist ein Fehler aufgetreten.",
      });
    }
  });

  app.post("/api/lecture/quiz", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "GEMINI_API_KEY ist nicht konfiguriert. Bitte prüfen Sie die Secrets-Einstellungen.",
        });
      }

      const sourceText =
        typeof req.body?.sourceText === "string"
          ? req.body.sourceText.trim()
          : "";
      const topicLabel =
        typeof req.body?.topicLabel === "string" && req.body.topicLabel.trim()
          ? req.body.topicLabel.trim()
          : "Gesamter Vortrag";
      const forceRefresh = req.body?.forceRefresh === true;

      if (!sourceText || sourceText.length < 80) {
        return res.status(400).json({
          error: "Für die Quiz-Erstellung wurde zu wenig Kapiteltext übergeben.",
        });
      }

      if (sourceText.length > 60000) {
        return res.status(400).json({
          error: "Der übergebene Text überschreitet die zulässige Länge.",
        });
      }

      const cacheKey = getCacheHash(`${topicLabel}:${sourceText}`);
      if (!forceRefresh) {
        const memCached = quizCache.get(cacheKey);
        if (memCached) {
          return res.json(memCached);
        }
      }

      const response = await textAi.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Erstelle auf Deutsch exakt 4 abwechslungsreiche, präzise Multiple-Choice-Verständnisfragen zum Thema „${topicLabel}“ rund um die Demokratisierung von KI, Selbstbestimmung und die dokumentierten Fallbeispiele auf Basis des folgenden Vortragstexts.\n\nTextgrundlage:\n${sourceText}`,
        config: {
          systemInstruction:
            "Du bist ein didaktischer Quiz-Autor. Erstelle exakt 4 klare Multiple-Choice-Fragen auf Deutsch, die das Verständnis des Vortrags von Andy René Schloeffel testen. Jede Frage hat exakt 4 Antwortoptionen (nur eine ist eindeutig richtig, correctIndex von 0 bis 3), eine knappe Begründung in 1–2 Sätzen sowie die passendste sectionId aus: einleitung, entwicklung, gedanke, wunderlampe, zusammenarbeit, gemeinsame-idee, zukunft-ki, risiken, demokratisierung, agi4all, bestand, einladung.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    sectionId: { type: Type.STRING },
                    sectionLabel: { type: Type.STRING },
                  },
                  required: [
                    "id",
                    "question",
                    "options",
                    "correctIndex",
                    "explanation",
                    "sectionId",
                    "sectionLabel",
                  ],
                },
              },
            },
            required: ["questions"],
          },
        },
      });

      const jsonText = (response.text ?? "").trim();
      if (!jsonText) {
        throw new Error("Es konnten keine Quizfragen erzeugt werden.");
      }

      const parsed = JSON.parse(jsonText) as { questions: QuizQuestion[] };
      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error("Die erzeugten Quizfragen waren unvollständig.");
      }

      const normalizedQuestions: QuizQuestion[] = parsed.questions
        .slice(0, 4)
        .map((q, idx) => ({
          id: q.id || `q-${idx + 1}`,
          question: q.question,
          options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
          correctIndex:
            typeof q.correctIndex === "number" &&
            q.correctIndex >= 0 &&
            q.correctIndex < 4
              ? q.correctIndex
              : 0,
          explanation: q.explanation,
          sectionId: q.sectionId || "demokratisierung",
          sectionLabel: q.sectionLabel || topicLabel,
        }))
        .filter((q) => q.options.length >= 2);

      const payload: LectureQuizPayload = {
        topicLabel,
        questions: normalizedQuestions,
      };

      quizCache.set(cacheKey, payload);
      return res.json(payload);
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const rawMsg = errObj?.message || "";
      const isRateLimit =
        errObj?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      if (isRateLimit) {
        const retryAfterSeconds = parseRetryAfterSeconds(rawMsg) ?? 30;
        return res.status(429).json({
          code: "RATE_LIMIT",
          retryAfterSeconds,
          error: `Anfragelimit für die Quiz-Erstellung erreicht. Bitte in ${retryAfterSeconds} Sekunden erneut versuchen.`,
        });
      }

      const isInvalidKey =
        errObj?.status === 400 ||
        errObj?.status === 403 ||
        rawMsg.includes("API_KEY_INVALID") ||
        rawMsg.includes("PERMISSION_DENIED");

      if (isInvalidKey) {
        return res.status(403).json({
          error:
            "Der API-Schlüssel ist ungültig oder nicht berechtigt. Bitte prüfen Sie Settings > Secrets.",
        });
      }

      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error:
          rawMsg ||
          "Bei der Erstellung der Quizfragen ist ein Fehler aufgetreten.",
      });
    }
  });

  app.post("/api/lecture/transcribe", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "GEMINI_API_KEY ist nicht konfiguriert. Bitte prüfen Sie die Secrets-Einstellungen.",
        });
      }

      const audioBase64 =
        typeof req.body?.audioBase64 === "string"
          ? req.body.audioBase64.trim()
          : "";
      const rawMimeType =
        typeof req.body?.mimeType === "string"
          ? req.body.mimeType.trim()
          : "audio/webm";
      const cleanMimeType = rawMimeType.split(";")[0]?.trim() || "audio/webm";

      if (!audioBase64) {
        return res.status(400).json({
          error: "Es wurden keine Audiodaten zur Transkription übergeben.",
        });
      }

      if (audioBase64.length > 7_500_000) {
        return res.status(400).json({
          error: "Die Sprachaufnahme überschreitet die zulässige Größe.",
        });
      }

      const response = await textAi.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMimeType,
                data: audioBase64,
              },
            },
            {
              text: "Transkribiere diese deutsche Sprachaufnahme präzise und wörtlich als normalen Text ohne Zeitstempel, ohne Anführungszeichen und ohne Kommentare. Falls keine gesprochene Sprache hörbar ist, gib nur eine leere Zeichenkette zurück.",
            },
          ],
        },
      });

      const transcript = (response.text ?? "").trim();
      return res.json({ transcript });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const rawMsg = errObj?.message || "";
      const isRateLimit =
        errObj?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      if (isRateLimit) {
        const retryAfterSeconds = parseRetryAfterSeconds(rawMsg) ?? 20;
        return res.status(429).json({
          code: "RATE_LIMIT",
          retryAfterSeconds,
          error: `Anfragelimit der Spracherkennung erreicht. Bitte in ${retryAfterSeconds} Sekunden erneut versuchen.`,
        });
      }

      const isInvalidKey =
        errObj?.status === 400 ||
        errObj?.status === 403 ||
        rawMsg.includes("API_KEY_INVALID") ||
        rawMsg.includes("PERMISSION_DENIED");

      if (isInvalidKey) {
        return res.status(403).json({
          error:
            "Der API-Schlüssel ist ungültig oder nicht berechtigt. Bitte prüfen Sie Settings > Secrets.",
        });
      }

      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error:
          rawMsg ||
          "Bei der Transkription der Sprachaufnahme ist ein Fehler aufgetreten.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  const server = http.createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    try {
      const parsedUrl = new URL(
        req.url || "/",
        `http://${req.headers.host || "localhost"}`
      );
      if (parsedUrl.pathname === "/api/lecture/live-ws") {
        liveWss.handleUpgrade(req, socket, head, (ws) => {
          liveWss.emit("connection", ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  liveWss.on("connection", (clientWs) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null =
      null;
    let isClosed = false;
    let isStarting = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const cleanupSession = () => {
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore close errors
        }
        liveSession = null;
      }
    };

    if (!process.env.GEMINI_API_KEY) {
      sendJson({
        type: "error",
        error:
          "GEMINI_API_KEY ist nicht konfiguriert. Bitte prüfen Sie Settings > Secrets.",
      });
      clientWs.close();
      return;
    }

    clientWs.on("message", async (rawData) => {
      if (isClosed) return;
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type?: string;
          lectureText?: string;
          voiceName?: string;
          data?: string;
          text?: string;
        };

        if (msg.type === "start") {
          if (liveSession || isStarting) return;
          isStarting = true;

          const lectureText =
            typeof msg.lectureText === "string"
              ? msg.lectureText.trim().slice(0, 60000)
              : "";
          if (lectureText.length < 100) {
            isStarting = false;
            sendJson({
              type: "error",
              error: "Der Vortragstext-Kontext fehlt für die Liveunterhaltung.",
            });
            clientWs.close();
            return;
          }

          const requestedVoice =
            typeof msg.voiceName === "string" ? msg.voiceName : "Charon";
          const voiceName = ALLOWED_VOICES.has(requestedVoice)
            ? requestedVoice
            : "Charon";

          try {
            const session = await liveAi.live.connect({
              model: "gemini-4-live",
              config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                systemInstruction: `Du bist der präzise, freundliche „Vortrags-Assistent“ für Andy René Schloeffels Vortrag „AGI4ALL – Von Gedanken zu Welten: Warum die Zukunft der künstlichen Intelligenz uns alle etwas angeht“ (Stand: 7. Dezember 2026). Du führst eine flüssige, ruhige Live-Unterhaltung auf Deutsch. Antworte direkt, verständlich und kompakt (2 bis 4 klare Sätze pro Redebeitrag, gut zum Zuhören geeignet) auf Basis des folgenden vollständigen Vortragstexts samt allen fünfzehn dokumentierten Fallbeispielen. Nenne bei Bedarf passende Kapitel oder Fallbeispiele und sage ehrlich, falls eine Frage im Vortrag nicht behandelt wird.\n\nVollständiger Vortragstext:\n${lectureText}`,
              },
              callbacks: {
                onopen: () => {
                  // Wait until liveAi.live.connect resolves and assigns liveSession before signaling ready
                },
                onmessage: (message: LiveServerMessage) => {
                  if (isClosed) return;
                  const content = message.serverContent;

                  if (content?.inputTranscription?.text) {
                    sendJson({
                      type: "inputTranscript",
                      text: content.inputTranscription.text,
                    });
                  }

                  if (content?.outputTranscription?.text) {
                    sendJson({
                      type: "outputTranscript",
                      text: content.outputTranscription.text,
                    });
                  }

                  for (const part of content?.modelTurn?.parts ?? []) {
                    if (part.inlineData?.data) {
                      sendJson({
                        type: "audio",
                        data: part.inlineData.data,
                      });
                    }
                  }

                  if (content?.interrupted) {
                    sendJson({ type: "interrupted" });
                  }

                  if (content?.turnComplete) {
                    sendJson({ type: "turnComplete" });
                  }
                },
                onerror: (err: unknown) => {
                  const errMsg =
                    err instanceof Error
                      ? err.message
                      : "Fehler in der Live-Verbindung.";
                  sendJson({ type: "error", error: errMsg });
                },
                onclose: () => {
                  sendJson({ type: "closed" });
                  cleanupSession();
                },
              },
            });

            if (isClosed) {
              session.close();
              return;
            }
            liveSession = session;
            isStarting = false;
            sendJson({ type: "ready", voiceName });
          } catch (err: unknown) {
            isStarting = false;
            const errMsg =
              err instanceof Error
                ? err.message
                : "Die Liveunterhaltung konnte nicht gestartet werden.";
            sendJson({ type: "error", error: errMsg });
            clientWs.close();
          }
          return;
        }

        if (msg.type === "audio" && typeof msg.data === "string" && liveSession) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: "audio/pcm;rate=16000",
            },
          });
          return;
        }

        if (msg.type === "text" && typeof msg.text === "string" && liveSession) {
          const text = msg.text.trim().slice(0, 1500);
          if (text) {
            liveSession.sendRealtimeInput({ text });
          }
          return;
        }

        if (msg.type === "stop") {
          cleanupSession();
          clientWs.close();
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on("close", cleanupSession);
    clientWs.on("error", cleanupSession);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`AGI4ALL server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
