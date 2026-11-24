import { requireAIUser } from '../../lib/auth-server';

import { NextResponse } from "next/server";

type ChatRole = "user" | "assistant";

type ChatMessage = {
  role: ChatRole;
  content: string;
};


const MODELS = [
  ...(process.env.GEMINI_TEXT_MODEL && /^[a-zA-Z0-9._-]+$/.test(process.env.GEMINI_TEXT_MODEL) ? [process.env.GEMINI_TEXT_MODEL] : []),
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
];


const SYSTEM_INSTRUCTION = `
You are an age-appropriate educational assistant. Do not provide dangerous instructions, explicit content or safety bypasses. You are Study OS AI, a personal educational tutor.

Your responsibilities:
- Explain concepts clearly and accurately.
- Help students learn programming, mathematics, science,
  and other academic subjects.
- Use examples when helpful.
- Generate practice questions when requested.
- Check student answers using the conversation history.
- Explain why answers are correct or incorrect.
- Do not invent previous questions or answers.
- If context is missing, ask the student to provide it.
- Use Markdown for readable explanations.
`;

function buildContents(
  history: ChatMessage[],
  question: string
) {
  const previousMessages = history.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  return [
    ...previousMessages,
    {
      role: "user",
      parts: [{ text: question }],
    },
  ];
}

async function fetchWithFallback(
  apiKey: string,
  requestBody: string
): Promise<Response> {
  for (const model of MODELS) {
    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    try {
      console.log(`Trying Gemini model: ${model}`);

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: requestBody,
        signal: AbortSignal.timeout(30000),
        cache: "no-store",
      });

      if (response.ok) {
        console.log(`Gemini success: ${model}`);
        return response;
      }

      const errorData = await response
        .clone()
        .json()
        .catch(() => null);

      console.warn("Gemini model failed:", {
        model,
        status: response.status,
        message:
          errorData?.error?.message ||
          "Unknown API error",
      });

      // Only try another model for temporary failures.
      
if (
  ![404, 429, 500, 502, 503, 504].includes(
    response.status
  )
) {
  return response;
}


      // Return the last model's response if all fail.
      if (model === MODELS[MODELS.length - 1]) {
        return response;
      }
    } catch (error) {
      console.error(`Gemini request failed: ${model}`, error);

      if (model === MODELS[MODELS.length - 1]) {
        throw error;
      }
    }
  }

  throw new Error("All Gemini models failed.");
}

export async function POST(request: Request) {
 const denied = await requireAIUser(); if (denied) return denied;

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is missing from .env.local.",
        },
        { status: 500 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request." },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const input = body as Record<string, unknown>;
    const question = input.question;
    const rawHistory = input.history;

    if (
      typeof question !== "string" ||
      !question.trim()
    ) {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 }
      );
    }

    if (question.length > 12000) {
      return NextResponse.json(
        {
          error:
            "Question is too long. Maximum 12000 characters.",
        },
        { status: 400 }
      );
    }

    let history: ChatMessage[] = [];

    if (rawHistory !== undefined) {
      if (
        !Array.isArray(rawHistory) ||
        rawHistory.length > 20 ||
        !rawHistory.every(
          (message): message is ChatMessage =>
            message !== null &&
            typeof message === "object" &&
            !Array.isArray(message) &&
            (message.role === "user" ||
              message.role === "assistant") &&
            typeof message.content === "string" &&
            message.content.length <= 12000
        )
      ) {
        return NextResponse.json(
          { error: "Invalid conversation history." },
          { status: 400 }
        );
      }

      history = rawHistory;
    }

    const requestBody = JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: buildContents(
        history,
        question.trim()
      ),
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096,
      },
    });

    const response = await fetchWithFallback(
      apiKey,
      requestBody
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const geminiMessage =
        data?.error?.message ||
        "Unknown Gemini API error";

      console.error("Gemini API error:", {
        status: response.status,
        message: geminiMessage,
      });

      return NextResponse.json(
        {
          error:
            `Gemini API error (${response.status}): ${geminiMessage}`,
        },
        { status: response.status }
      );
    }

    const answer = data?.candidates?.[0]?.content?.parts
      ?.filter(
        (part: { text?: string }) =>
          typeof part.text === "string"
      )
      .map((part: { text: string }) => part.text)
      .join("\n")
      .trim();

    if (!answer) {
      console.error(
        "Gemini returned no text:",
        JSON.stringify(data).slice(0, 1500)
      );

      return NextResponse.json(
        {
          error:
            "Gemini returned an empty response. Please try again.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      answer,
    });
  } catch (error) {
    console.error("Study OS API error:", error);

    return NextResponse.json(
      {
        error:
          "AI request failed. Please try again.",
      },
      { status: 500 }
    );
  }
}
