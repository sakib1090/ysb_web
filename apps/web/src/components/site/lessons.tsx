"use client";
import { CheckCircle2, Circle } from "lucide-react";
import { actions, toast, useDemo } from "@/lib/store";
import { Card, CardHeader, Progress } from "../ui/primitives";

const titles = ["Why validation matters", "Writing your assumptions", "Finding people to interview", "Running a customer interview", "Smoke tests and landing pages", "Reading the signals", "Go, pivot or stop"];

export function LessonList({ slug, count }: { slug: string; count: number }) {
  const done = useDemo((s) => s.completedLessons.filter((x) => x.startsWith(slug + ":")));
  const pct = Math.round((done.length / count) * 100);
  return (
    <Card>
      <CardHeader title="Course progress" description={`${done.length} of ${count} lessons complete`} action={<span className="text-sm font-semibold tabular-nums">{pct}%</span>} />
      <div className="px-5 pt-4"><Progress value={pct} /></div>
      <ol className="mt-2 divide-y divide-ink-100">
        {Array.from({ length: count }, (_, i) => {
          const key = `${slug}:${i + 1}`;
          const isDone = done.includes(key);
          return (
            <li key={key}>
              <button
                onClick={() => {
                  void actions.toggleLesson(key).then((r) => {
                    if (r.ok && !isDone && done.length + 1 === count) toast("Course complete", "Your certificate is in your dashboard.");
                  });
                }}
                className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-ink-50"
              >
                {isDone ? <CheckCircle2 className="size-5 text-brand-600" /> : <Circle className="size-5 text-ink-300" />}
                <span className="flex-1">
                  <span className="block text-xs text-ink-500">Lesson {i + 1}</span>
                  <span className="block text-sm font-medium">{titles[i % titles.length]}</span>
                </span>
                <span className="text-xs text-ink-500">{isDone ? "Completed" : "Mark complete"}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
