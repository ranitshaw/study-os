
"use client";

import { useEffect, useState } from "react";

type Subject = {
  id: string;
  name: string;
  semester: string;
  progress: number;
};

export default function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [name, setName] = useState("");
  const [semester, setSemester] = useState("1");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("study-os-subjects");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setSubjects(parsed);
      }
    } catch (error) {
      console.error("Failed to load subjects:", error);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(
        "study-os-subjects",
        JSON.stringify(subjects)
      );
    }
  }, [subjects, loaded]);

  function addSubject() {
    if (!name.trim()) return;

    const newSubject: Subject = {
      id: crypto.randomUUID(),
      name: name.trim(),
      semester,
      progress: 0,
    };

    setSubjects((old) => [...old, newSubject]);
    setName("");
  }

  function updateProgress(id: string, value: number) {
    setSubjects((old) =>
      old.map((subject) =>
        subject.id === id
          ? { ...subject, progress: value }
          : subject
      )
    );
  }

  function deleteSubject(id: string) {
    if (!window.confirm("Delete this subject?")) return;
    setSubjects((old) =>
      old.filter((subject) => subject.id !== id)
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <p className="text-blue-400 text-xs tracking-widest">
          ACADEMIC WORKSPACE
        </p>
        <h1 className="text-3xl font-bold mt-2">
          My Subjects
        </h1>
        <p className="text-slate-400 text-sm mt-2">
          Manage your college subjects and track progress.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold mb-4">
          Add New Subject
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addSubject();
          }}
          className="flex flex-col md:flex-row gap-3"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Engineering Mathematics"
            className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-lg p-3 text-white"
          />

          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg p-3 text-white"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={String(s)}>
                Semester {s}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="bg-blue-600 hover:bg-blue-500 px-5 py-3 rounded-lg font-medium"
          >
            + Add Subject
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {subjects.map((subject) => (
          <div
            key={subject.id}
            className="bg-slate-900 border border-slate-800 rounded-xl p-5"
          >
            <div className="flex justify-between gap-3">
              <div>
                <p className="text-xs text-blue-400 mb-2">
                  SEMESTER {subject.semester}
                </p>
                <h3 className="text-lg font-semibold">
                  {subject.name}
                </h3>
              </div>

              <button
                onClick={() => deleteSubject(subject.id)}
                className="text-red-400 text-sm hover:text-red-300"
              >
                Delete
              </button>
            </div>

            <div className="flex justify-between mt-6 text-sm">
              <span className="text-slate-400">Progress</span>
              <span>{subject.progress}%</span>
            </div>

            <div className="h-2 bg-slate-800 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full"
                style={{ width: `${subject.progress}%` }}
              />
            </div>

            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={subject.progress}
              onChange={(e) =>
                updateProgress(subject.id, Number(e.target.value))
              }
              aria-label={`Progress for ${subject.name}`}
              className="w-full mt-5 accent-blue-500"
            />
          </div>
        ))}
      </div>

      {subjects.length === 0 && (
        <div className="text-center border border-dashed border-slate-700 rounded-xl p-10">
          <p className="text-slate-400">
            No subjects added yet.
          </p>
          <p className="text-slate-500 text-sm mt-2">
            Add your first college subject above.
          </p>
        </div>
      )}
    </section>
  );
}
