"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LuCopy, LuCrown, LuLogOut, LuPlus, LuUsers } from "react-icons/lu";
import {
  createPlayerTeam,
  disbandPlayerTeam,
  joinPlayerTeam,
  leavePlayerTeam,
} from "./actions";

interface TeamMemberView {
  name: string;
}

export interface PlayerTeamView {
  id: string;
  name: string;
  joinCode: string;
  isCreator: boolean;
  members: TeamMemberView[];
}

export default function PlayerTeamsPanel({
  teams,
}: {
  teams: PlayerTeamView[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setBusy(true);
    setErrorMessage("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      router.refresh();
      return true;
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "The team could not be updated.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const created = await runAction(
      () => createPlayerTeam(String(data.get("name") ?? "")),
      "Team created.",
    );
    if (created) form.reset();
  }

  async function handleJoin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const joined = await runAction(
      () => joinPlayerTeam(String(data.get("joinCode") ?? "")),
      "You joined the team.",
    );
    if (joined) form.reset();
  }

  async function copyInviteCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice("Invite code copied.");
      setErrorMessage("");
    } catch {
      setErrorMessage("Could not copy the invite code. Select and copy it manually.");
      setNotice("");
    }
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-zinc-800 bg-[#141D26] p-5"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B7F34A]/10 text-[#B7F34A]">
              <LuPlus size={19} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-100">Create a team</h2>
              <p className="mt-1 text-xs text-zinc-500">Share the invite code with your players.</p>
            </div>
          </div>
          <label htmlFor="team-name" className="mt-5 block text-xs font-semibold text-zinc-300">
            Team name
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="team-name"
              name="name"
              required
              minLength={2}
              maxLength={40}
              placeholder="e.g. Saturday Strikers"
              className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-white placeholder:text-zinc-600 focus:border-[#B7F34A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:opacity-60"
            >
              Create
            </button>
          </div>
        </form>

        <form
          onSubmit={handleJoin}
          className="rounded-2xl border border-zinc-800 bg-[#141D26] p-5"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B7F34A]/10 text-[#B7F34A]">
              <LuUsers size={19} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-100">Join a team</h2>
              <p className="mt-1 text-xs text-zinc-500">Enter the 10-character invite code.</p>
            </div>
          </div>
          <label htmlFor="team-join-code" className="mt-5 block text-xs font-semibold text-zinc-300">
            Invite code
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="team-join-code"
              name="joinCode"
              required
              minLength={10}
              maxLength={10}
              autoCapitalize="characters"
              placeholder="A1B2C3D4E5"
              className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs uppercase tracking-wider text-white placeholder:text-zinc-600 focus:border-[#B7F34A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl border border-zinc-700 px-4 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-[#B7F34A]/50 disabled:opacity-60"
            >
              Join
            </button>
          </div>
        </form>
      </section>

      {(errorMessage || notice) && (
        <p
          role={errorMessage ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs ${
            errorMessage
              ? "border-red-500/20 bg-red-500/5 text-red-300"
              : "border-emerald-500/20 bg-emerald-500/5 text-emerald-300"
          }`}
        >
          {errorMessage || notice}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#141D26]">
        <div className="flex items-center justify-between border-b border-zinc-800 p-5">
          <div>
            <h2 className="text-sm font-bold text-zinc-100">Your teams</h2>
            <p className="mt-1 text-xs text-zinc-500">
              {teams.length} {teams.length === 1 ? "team" : "teams"}
            </p>
          </div>
          <LuUsers className="text-[#B7F34A]" size={20} />
        </div>

        {teams.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <LuUsers className="mx-auto text-zinc-600" size={30} />
            <h3 className="mt-3 text-sm font-bold text-zinc-200">No teams yet</h3>
            <p className="mt-1 text-xs text-zinc-500">
              Create a team or join one using an invite code.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-5 xl:grid-cols-2">
            {teams.map((team) => (
              <article
                key={team.id}
                className="rounded-xl border border-zinc-800 bg-[#0C1114] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-zinc-100">{team.name}</h3>
                    <p className="mt-1 text-xs text-zinc-500">
                      {team.members.length} {team.members.length === 1 ? "player" : "players"}
                      {team.isCreator ? " · Team creator" : ""}
                    </p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B7F34A]/10 text-[#B7F34A]">
                    {team.isCreator ? <LuCrown size={17} /> : <LuUsers size={17} />}
                  </span>
                </div>

                <div className="mt-4 rounded-lg border border-zinc-800 bg-[#141D26] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                    Invite code
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <code className="font-mono text-sm font-bold tracking-widest text-[#B7F34A]">
                      {team.joinCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyInviteCode(team.joinCode)}
                      aria-label={`Copy invite code for ${team.name}`}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    >
                      <LuCopy size={15} />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {team.members.map((member, index) => (
                    <span
                      key={`${team.id}-${index}`}
                      className="rounded-full border border-zinc-700 bg-[#141D26] px-2.5 py-1 text-[10px] text-zinc-300"
                    >
                      {member.name}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex justify-end border-t border-zinc-800 pt-3">
                  {team.isCreator ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Disband "${team.name}" and remove all of its members?`)) {
                          void runAction(
                            () => disbandPlayerTeam(team.id),
                            `${team.name} was disbanded.`,
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-300 hover:text-red-200 disabled:opacity-60"
                    >
                      <LuLogOut size={14} /> Disband team
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Leave "${team.name}"?`)) {
                          void runAction(
                            () => leavePlayerTeam(team.id),
                            `You left ${team.name}.`,
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-red-300 disabled:opacity-60"
                    >
                      <LuLogOut size={14} /> Leave team
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
