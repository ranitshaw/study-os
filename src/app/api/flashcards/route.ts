import { requireAIUser } from '../../lib/auth-server';
import { NextResponse } from "next/server";

const MODELS = [
  ...(process.env.GEMINI_TEXT_MODEL && /^[a-zA-Z0-9._-]+$/.test(process.env.GEMINI_TEXT_MODEL) ? [process.env.GEMINI_TEXT_MODEL] : []),
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
];

type Flashcard = {
  question: string;
  answer: string;
};

export async function POST(request: Request) {
 const denied = await requireAIUser(); if (denied) return denied;

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key is missing." },
        { status: 500 }
      );
    }

    const { title, content } = await request.json();

    if (
      typeof content !== "string" ||
      !content.trim() ||
      content.length > 12000
    ) {
      return NextResponse.json(
        { error: "Provide valid study notes under 12000 characters." },
        { status: 400 }
      );
    }

    const prompt = `
You are an age-appropriate educational assistant. Do not provide dangerous instructions, explicit content or safety bypasses. You are Study OS AI, an educational flashcard generator.

Generate between 1 and 15 flashcards based on the following study notes.

Rules for quantity:
- Generate only as many cards as the content supports.
- For a single fact, generate only one flashcard.
- For short notes, generate 2 to 5 flashcards if supported.
- For detailed notes, generate up to 15 flashcards.
- Never repeat the same concept just to increase the card count.
- Do not invent information missing from the notes.

Title: ${typeof title === "string" ? title : "Study Notes"}

Content:
${content}

Rules:
- Focus on important concepts.
- Keep questions clear.
- Keep answers concise and accurate.
- Avoid duplicate questions.
- Increase difficulty gradually.
- Return only a JSON array.
- Each object must contain question and answer.
- Do not include Markdown formatting.

Example:
[
  {
    "question": "What is Python?",
    "answer": "A high-level programming language."
  }
]
`;

    for (const model of MODELS) {
      try {
        console.log(`Generating flashcards with: ${model}`);

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [{ text: prompt }],
                },
              ],
              generationConfig: {
                temperature: 0.4,
                maxOutputTokens: 4096,
                responseMimeType: "application/json",
              },
            }),
            signal: AbortSignal.timeout(30000),
            cache: "no-store",
          }
        );

        if (!response.ok) {
          console.warn(
            `Flashcards model ${model} failed:`,
            response.status
          );

          if (
            ![404, 429, 500, 502, 503, 504].includes(
              response.status
            )
          ) {
            return NextResponse.json(
              { error: `Gemini API error (${response.status}).` },
              { status: response.status }
            );
          }

          continue;
        }

        const data = await response.json();

        const text = data?.candidates?.[0]?.content?.parts
          ?.filter(
            (part: { text?: string; thought?: boolean }) =>
              typeof part.text === "string" && !part.thought
          )
          .map((part: { text: string }) => part.text)
          .join("");

        if (!text) {
          continue;
        }

        const cleanedText = text
          .replace(/^```json\s*/i, "")
          .replace(/```\s*$/, "")
          .trim();

        const parsed: unknown = JSON.parse(cleanedText);

        if (
          !Array.isArray(parsed) ||
          parsed.length === 0 ||
          parsed.length > 20
        ) {
          continue;
        }

        const cards: Flashcard[] = parsed.filter(
          (card): card is Flashcard =>
            card !== null &&
            typeof card === "object" &&
            typeof card.question === "string" &&
            typeof card.answer === "string" &&
            card.question.trim().length > 0 &&
            card.answer.trim().length > 0
        );

        if (cards.length === 0) {
          continue;
        }

        console.log(`Flashcards generated with: ${model}`);

        return NextResponse.json({
          cards,
          model,
        });
      } catch (error) {
        console.error(
          `Flashcards generation failed with ${model}:`,
          error
        );
      }
    }

    return NextResponse.json(
      {
        error:
          "Flashcard generation is temporarily unavailable. Please try again later.",
      },
      { status: 503 }
    );
  } catch (error) {
    console.error("Flashcards API error:", error);

    return NextResponse.json(
      { error: "Failed to generate flashcards." },
      { status: 500 }
    );
  }
}