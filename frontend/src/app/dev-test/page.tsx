"use client";

// THROWAWAY page for Prompt 1: proves the mock data layer + hooks work. Replaced by real UI in later prompts.
import { usePatients } from "@/lib/hooks";
import { API_MODE } from "@/lib/api";

export default function DevTestPage() {
  const { data, isLoading, error } = usePatients({ pageSize: 50 });

  return (
    <main className="mx-auto w-full max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Mock data layer test</h1>
      <p className="mb-4 text-sm text-zinc-500">
        API mode: <code>{API_MODE}</code> · Demo – synthetic data only
      </p>
      {isLoading && <p>Loading patients…</p>}
      {error && <p className="text-red-600">Error: {(error as Error).message}</p>}
      {data && (
        <>
          <p className="mb-2 text-sm">{data.total} patients</p>
          <ul className="divide-y rounded border">
            {data.items.map((p) => (
              <li key={p.id} className="flex justify-between p-3 text-sm">
                <span>
                  {p.name.given.join(" ")} {p.name.family}
                  <span className="ml-2 text-zinc-500">{p.identifier[0]?.value}</span>
                </span>
                <span className="text-zinc-500">{p.status}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
