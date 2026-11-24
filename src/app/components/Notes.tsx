
"use client";

import { useEffect, useState } from "react";

type Note = {
  id: string;
  title: string;
  content: string;
  subject?: string;
};

type NotesProps = {
  onAskAI: (question: string) => void;
  onGenerateFlashcards: (content: string) => void;
};

export default function Notes({
  onAskAI,
  onGenerateFlashcards,
}: NotesProps) {

const [notes, setNotes] = useState<Note[]>([]);
const [title, setTitle] = useState("");
const [content, setContent] = useState("");
const [editingId, setEditingId] = useState<string | null>(null);
const [loaded, setLoaded] = useState(false);
const [search, setSearch] = useState("");
const [subject, setSubject] = useState("General");

const filteredNotes = notes.filter((note) => {
  const query = search.toLowerCase().trim();

  return (
    note.title.toLowerCase().includes(query) ||
    note.content.toLowerCase().includes(query)
  );
});
function addNote() {
  if (!title.trim() && !content.trim()) return;

  if (editingId !== null) {
    setNotes((previous) =>
      previous.map((note) =>
        note.id === editingId
          ? {
              ...note,
               title: title.trim() || "Untitled Note",
    content: content.trim(),
    subject: subject,
            }
          : note
      )
    );

    setEditingId(null);
  } else {
    const newNote: Note = {
      id: crypto.randomUUID(),
      title: title.trim() || "Untitled Note",
      content: content.trim(),
      subject: subject,
    };

    setNotes((previous) => [newNote, ...previous]);
  }

  setTitle("");
  setContent("");
}

  
useEffect(() => {
  try {
    const saved = localStorage.getItem("study-os-notes");

    if (saved) {
      const parsed = JSON.parse(saved);

      if (Array.isArray(parsed)) {
        setNotes(parsed);
      }
    }
  } catch (error) {
    console.error("Failed to load notes:", error);
  }

  setLoaded(true);
}, []);

useEffect(() => {
  if (!loaded) return;

  localStorage.setItem(
    "study-os-notes",
    JSON.stringify(notes)
  );
}, [notes, loaded]);

function editNote(note: Note) {
  setEditingId(note.id);
  setTitle(note.title);
  setContent(note.content);
  setSubject(note.subject || "General");
  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}
function explainWithAI(note: Note) {
  const question = `
Explain this study note in simple language.

Subject: ${note.subject || "General"}
Title: ${note.title}
Content: ${note.content}

Please provide:
1. A beginner-friendly explanation.
2. An example.
3. Three important points to remember.
`;

  onAskAI(question);
}

function summarizeWithAI(note: Note) {
  const question = `
Summarize the following study note for exam revision.

Subject: ${note.subject || "General"}
Title: ${note.title}
Content: ${note.content}

Please provide:
1. A short summary.
2. Five important points.
3. Important definitions or formulas, if relevant.
4. A quick revision checklist.

Use simple language and stay accurate to the note.
`;

  onAskAI(question);
}

function generateQuestions(note: Note) {
  const question = `
You are my personal Study OS exam preparation tutor.

Generate practice questions based on this study note.

Subject: ${note.subject || "General"}
Title: ${note.title}
Content: ${note.content}

Create:
1. Five multiple-choice questions with four options each.
2. Three short-answer questions.
3. Two challenging conceptual questions.

Rules:
- Base the questions on the provided note.
- Increase difficulty gradually.
- Do not reveal the answers immediately.
- Ask me to submit my answers.
- After I answer, check my responses and explain mistakes.
`;

  onAskAI(question);
}

function deleteNote(id: string) {
  const confirmed = window.confirm(
    "Are you sure you want to delete this note?"
  );

  if (!confirmed) return;

  setNotes((previous) =>
    previous.filter((note) => note.id !== id)
  );

  if (editingId === id) {
    setEditingId(null);
    setTitle("");
    setContent("");
  }
}

  return (
    <section className="space-y-6">
      <div>
        <p className="text-blue-400 text-sm tracking-widest">
          PERSONAL KNOWLEDGE BASE
        </p>
        <h1 className="text-3xl font-bold mt-2">
          My Notes
        </h1>
        <p className="text-slate-400 mt-2">
          Capture ideas, concepts, and study notes.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-xl font-semibold">
          Create New Note
        </h2>
<input
  type="text"
  placeholder="Search your notes..."
  value={search}
  onChange={(e) => setSearch(e.target.value)}
  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-white outline-none focus:border-blue-500"
/>

<select
  value={subject}
  onChange={(e) => setSubject(e.target.value)}
  className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-white"
>
  <option value="General">General</option>
  <option value="Mathematics">Mathematics</option>
  <option value="Programming">Programming</option>
  <option value="Artificial Intelligence">Artificial Intelligence</option>
  <option value="Engineering">Engineering</option>
</select>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title..."
          className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-white"
        />

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write your notes here..."
          rows={6}
          className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-white"
        />

        <button
          onClick={addNote}
          className="bg-blue-600 hover:bg-blue-700 px-5 py-3 rounded-lg font-medium"
        >
          Save Note
        </button>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">
          Saved Notes ({notes.length})
        </h2>

{filteredNotes.length === 0 ? (
  <p className="text-slate-400">
    No matching notes found.
  </p>
) : (
  filteredNotes.map((note) => (

            <div
              key={note.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5"
            >
              <h3 className="text-lg font-semibold">
                {note.title}
              </h3>

<p className="text-sm text-blue-400 mt-1">
  {note.subject || "General"}
</p>

              <p className="text-slate-300 mt-2 whitespace-pre-wrap">
                {note.content}
              </p>

<button
  onClick={() => editNote(note)}
  className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
>
  Edit Note
</button>

<button
  onClick={() => generateQuestions(note)}
  className="mt-4 ml-2 rounded-lg bg-amber-600 px-4 py-2 text-sm text-white hover:bg-amber-700"
>
  Generate Questions
</button>
<button
  onClick={() =>
    onGenerateFlashcards(
      `Subject: ${note.subject || "General"}\nTitle: ${note.title}\n\n${note.content}`
    )
  }
  className="mt-4 ml-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-700"
>
  Generate Flashcards
</button>

<button
  onClick={() => summarizeWithAI(note)}
  className="mt-4 ml-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700"
>
  Summarize with AI
</button>

<button
  onClick={() => deleteNote(note.id)}
  className="mt-4 ml-2 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
>
  Delete Note
</button>
<button
  onClick={() => explainWithAI(note)}
  className="mt-4 ml-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-700"
>
  ✨ Explain with AI
</button>

            </div>
          ))
        )}
      </div>
    </section>
  );
}
