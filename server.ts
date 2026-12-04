import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    const err = new Error(
      'Gemini AI is not yet configured. Please add GEMINI_API_KEY in the AI Studio Settings > Secrets panel.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(operation: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function handleGeminiError(res: Response, error: unknown, fallbackMessage: string): void {
  const errObj = error as { statusCode?: number; status?: number; code?: string; message?: string };
  const rawMessage = errObj?.message || String(error);

  if (errObj?.code === 'GEMINI_NOT_CONFIGURED' || errObj?.statusCode === 503) {
    res.status(503).json({
      code: 'GEMINI_NOT_CONFIGURED',
      error:
        'Gemini AI is not yet configured. Please check or add your GEMINI_API_KEY in the AI Studio Settings > Secrets panel.',
    });
    return;
  }

  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    errObj?.status === 403 ||
    errObj?.status === 401
  ) {
    res.status(403).json({
      code: 'GEMINI_AUTH_ERROR',
      error:
        'Unable to authenticate with Gemini AI. Please verify your GEMINI_API_KEY in the AI Studio Settings > Secrets panel.',
    });
    return;
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || errObj?.status === 429) {
    res.status(429).json({
      code: 'GEMINI_RATE_LIMIT',
      error:
        'Gemini AI request limit reached right now. Please wait a few moments and try again.',
    });
    return;
  }

  console.error('Gemini API error:', rawMessage);
  res.status(500).json({
    code: 'GEMINI_REQUEST_FAILED',
    error: fallbackMessage,
  });
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check endpoint (never leaks secrets)
app.get('/api/health', (_req: Request, res: Response) => {
  const geminiConfigured = Boolean(getConfiguredApiKey());
  res.json({
    ok: true,
    geminiConfigured,
    message: geminiConfigured
      ? 'Gemini AI is connected and ready.'
      : 'Gemini AI requires GEMINI_API_KEY configuration in Settings > Secrets.',
  });
});

// 1. AI Learning Assistant Chat Endpoint
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      messages?: Array<{ role: 'user' | 'model'; text: string }>;
      subject?: string;
      topic?: string;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const validMessages = messages
      .filter(
        (m) =>
          m &&
          (m.role === 'user' || m.role === 'model') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .slice(-16);

    if (validMessages.length === 0) {
      res.status(400).json({ error: 'Please enter a question to ask EduAssist AI.' });
      return;
    }

    const subjectContext =
      typeof body.subject === 'string' && body.subject.trim()
        ? `Subject focus: ${body.subject.trim()}.`
        : '';
    const topicContext =
      typeof body.topic === 'string' && body.topic.trim()
        ? `Current topic: ${body.topic.trim()}.`
        : '';

    const ai = createGeminiClient();

    const contents = validMessages.map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.text.trim() }],
    }));

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: [
            'You are EduAssist AI, a supportive, patient, and clear academic tutor supporting SDG 4: Quality Education.',
            'Your goal is to explain difficult concepts in simple, beginner-friendly language that any student can understand.',
            'Structure your answers cleanly:',
            '- Start with a direct, easy-to-grasp 1-2 sentence summary.',
            '- Break down key ideas using short numbered steps or concise bullet points.',
            '- Include a relatable everyday example or analogy whenever helpful.',
            '- End with a brief encouraging check-in question or suggested next step if appropriate.',
            'Keep formatting clean using plain markdown (**bold** for key terms, bullet lists, numbered steps, or short code blocks). Avoid overly dense academic jargon unless you immediately define it simply.',
            subjectContext,
            topicContext,
          ]
            .filter(Boolean)
            .join('\n'),
        },
      })
    );

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'Gemini returned an empty response. Please try rephrasing your question.',
      });
      return;
    }

    res.json({ reply });
  } catch (error) {
    handleGeminiError(
      res,
      error,
      'Could not reach the AI Learning Assistant right now. Please try again.'
    );
  }
});

// 2. Quiz Generator Endpoint (with built-in Step-by-Step Explanations)
app.post('/api/quiz/generate', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      subject?: string;
      topic?: string;
      questionCount?: number;
      difficulty?: string;
    };

    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const rawCount = Number(body.questionCount) || 5;
    const questionCount = Math.min(10, Math.max(3, Math.round(rawCount)));
    const difficulty =
      body.difficulty === 'Intermediate' || body.difficulty === 'Advanced'
        ? body.difficulty
        : 'Beginner';

    if (!subject || !topic) {
      res.status(400).json({
        error: 'Please provide both a subject and a topic to generate a practice quiz.',
      });
      return;
    }

    const ai = createGeminiClient();

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create a ${difficulty}-level multiple-choice practice quiz with exactly ${questionCount} questions for the subject "${subject}" focusing on the topic "${topic}".
For every question:
- Write a clear, student-friendly question.
- Provide exactly 4 distinct answer choices.
- Set correctIndex (0, 1, 2, or 3) accurately.
- Provide a short conceptTag (2-4 words).
- Provide stepByStepExplanation as an array of 2-4 simple, numbered-style instructional steps explaining how to arrive at the right answer.
- Provide simpleExample: a short, concrete real-world example or worked mini-example in plain language.
- Provide optionFeedback: an array of exactly 4 short explanations (matching options 0..3 in order) explaining specifically why each option is correct or why that specific distractor is incorrect.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Concise quiz title.',
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    conceptTag: { type: Type.STRING },
                    stepByStepExplanation: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    simpleExample: { type: Type.STRING },
                    optionFeedback: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    'question',
                    'options',
                    'correctIndex',
                    'conceptTag',
                    'stepByStepExplanation',
                    'simpleExample',
                    'optionFeedback',
                  ],
                },
              },
            },
            required: ['title', 'questions'],
          },
          systemInstruction:
            'You are an educational assessment designer for SDG 4 Quality Education. Produce accurate, unambiguous multiple-choice questions and beginner-friendly step-by-step explanations with concrete examples. Ensure correctIndex strictly matches the correct option (0-3) and optionFeedback has 4 items matching the 4 options.',
        },
      })
    );

    const rawText = response.text;
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty quiz. Please try again.' });
      return;
    }

    const parsed = JSON.parse(stripJsonCodeFences(rawText)) as {
      title?: string;
      questions?: Array<{
        question?: string;
        options?: string[];
        correctIndex?: number;
        conceptTag?: string;
        stepByStepExplanation?: string[];
        simpleExample?: string;
        optionFeedback?: string[];
      }>;
    };

    const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
    if (rawQuestions.length === 0) {
      res.status(502).json({
        error: 'Could not generate questions for this topic. Try making the topic slightly more specific.',
      });
      return;
    }

    const normalizedQuestions = rawQuestions.slice(0, questionCount).map((q, index) => {
      const opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
      while (opts.length < 4) {
        opts.push(`Option ${opts.length + 1}`);
      }
      const safeCorrect =
        typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
          ? q.correctIndex
          : 0;
      const feedback = Array.isArray(q.optionFeedback) ? q.optionFeedback.slice(0, 4) : [];
      while (feedback.length < 4) {
        const idx = feedback.length;
        feedback.push(
          idx === safeCorrect
            ? 'This is the correct choice based on the core concept.'
            : 'This choice does not match the core concept for this question.'
        );
      }
      const steps =
        Array.isArray(q.stepByStepExplanation) && q.stepByStepExplanation.length > 0
          ? q.stepByStepExplanation
          : ['Review the core concept and compare it against each option.'];

      return {
        id: `q-${Date.now()}-${index}`,
        question: q.question?.trim() || `Practice question ${index + 1}`,
        options: opts,
        correctIndex: safeCorrect,
        conceptTag: q.conceptTag?.trim() || topic,
        stepByStepExplanation: steps,
        simpleExample:
          q.simpleExample?.trim() || 'Think of how this principle works in a simple everyday situation.',
        optionFeedback: feedback,
      };
    });

    res.json({
      id: `quiz-${Date.now()}`,
      title: parsed.title?.trim() || `${subject}: ${topic} Practice Quiz`,
      subject,
      topic,
      difficulty,
      questions: normalizedQuestions,
      createdAt: Date.now(),
    });
  } catch (error) {
    handleGeminiError(
      res,
      error,
      'Could not generate your practice quiz right now. Please try again.'
    );
  }
});

// 3. Deeper Step-by-Step Explanation Endpoint for Quiz Review
app.post('/api/quiz/explain', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      subject?: string;
      topic?: string;
      question?: string;
      options?: string[];
      selectedIndex?: number;
      correctIndex?: number;
      followUpQuestion?: string;
    };

    const options = Array.isArray(body.options) ? body.options : null;
    if (!body.question || !options || options.length === 0) {
      res.status(400).json({ error: 'Missing quiz question details to explain.' });
      return;
    }

    const selectedText =
      typeof body.selectedIndex === 'number' && options[body.selectedIndex]
        ? options[body.selectedIndex]
        : 'No option selected';
    const correctText =
      typeof body.correctIndex === 'number' && options[body.correctIndex]
        ? options[body.correctIndex]
        : options[0];

    const ai = createGeminiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `A student is reviewing a practice quiz question in ${body.subject || 'their studies'} (${body.topic || 'General'}).
Question: ${body.question}
Choices: ${options.map((opt, idx) => `${String.fromCharCode(65 + idx)}) ${opt}`).join(' | ')}
Student's answer: ${selectedText}
Correct answer: ${correctText}
${body.followUpQuestion ? `Student asks: ${body.followUpQuestion}` : 'Please give a warm, super clear step-by-step explanation of why the student’s chosen answer is right or wrong, how to solve it step by step, and one easy-to-remember example.'}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are EduAssist AI, an encouraging tutor. Explain answers in simple, beginner-friendly language with clear steps and a concrete everyday example.',
        },
      })
    );

    res.json({ explanation: response.text?.trim() || 'Unable to generate an explanation.' });
  } catch (error) {
    handleGeminiError(res, error, 'Could not load a detailed explanation right now.');
  }
});

// 4. Topic-Based Learning Study Guide Endpoint
app.post('/api/topics/guide', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      subject?: string;
      topic?: string;
    };

    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';

    if (!subject || !topic) {
      res.status(400).json({
        error: 'Please select a subject and enter a topic to generate a study guide.',
      });
      return;
    }

    const ai = createGeminiClient();

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create a beginner-friendly, structured study guide for a student learning "${topic}" in "${subject}".
Include:
1. A warm, clear overview (2-3 sentences).
2. 3 concise learning objectives.
3. 3-4 keyConcepts, each with a plain-language explanation and a relatable everyday analogy.
4. A stepByStepBreakdown (3-5 logical steps to master this topic).
5. A workedExample with a short problem or scenario, 2-4 solutionSteps, and a 1-sentence key takeaway.
6. 3 suggestedQuestions the student might ask an AI tutor to deepen understanding.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overview: { type: Type.STRING },
              learningObjectives: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              keyConcepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    plainExplanation: { type: Type.STRING },
                    everydayAnalogy: { type: Type.STRING },
                  },
                  required: ['name', 'plainExplanation', 'everydayAnalogy'],
                },
              },
              stepByStepBreakdown: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              workedExample: {
                type: Type.OBJECT,
                properties: {
                  problem: { type: Type.STRING },
                  solutionSteps: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  takeaway: { type: Type.STRING },
                },
                required: ['problem', 'solutionSteps', 'takeaway'],
              },
              suggestedQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'overview',
              'learningObjectives',
              'keyConcepts',
              'stepByStepBreakdown',
              'workedExample',
              'suggestedQuestions',
            ],
          },
          systemInstruction:
            'You are EduAssist AI creating accessible, high-clarity study guides aligned with SDG 4 Quality Education. Keep explanations clear, welcoming, and beginner-friendly.',
        },
      })
    );

    const rawText = response.text;
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty study guide. Please try again.' });
      return;
    }

    const parsed = JSON.parse(stripJsonCodeFences(rawText)) as {
      overview?: string;
      learningObjectives?: string[];
      keyConcepts?: Array<{
        name?: string;
        plainExplanation?: string;
        everydayAnalogy?: string;
      }>;
      stepByStepBreakdown?: string[];
      workedExample?: {
        problem?: string;
        solutionSteps?: string[];
        takeaway?: string;
      };
      suggestedQuestions?: string[];
    };

    res.json({
      id: `guide-${Date.now()}`,
      subject,
      topic,
      overview: parsed.overview || '',
      learningObjectives: Array.isArray(parsed.learningObjectives) ? parsed.learningObjectives : [],
      keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts : [],
      stepByStepBreakdown: Array.isArray(parsed.stepByStepBreakdown)
        ? parsed.stepByStepBreakdown
        : [],
      workedExample: {
        problem: parsed.workedExample?.problem || '',
        solutionSteps: Array.isArray(parsed.workedExample?.solutionSteps)
          ? parsed.workedExample.solutionSteps
          : [],
        takeaway: parsed.workedExample?.takeaway || '',
      },
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions) ? parsed.suggestedQuestions : [],
      generatedAt: Date.now(),
    });
  } catch (error) {
    handleGeminiError(
      res,
      error,
      'Could not generate the topic study guide right now. Please try again.'
    );
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduAssist AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
