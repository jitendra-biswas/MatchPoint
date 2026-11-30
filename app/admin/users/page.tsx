import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import AdminSidebar from "../components/AdminSidebar";
import AdminUsersTable from "./users-table";

export const instant = false;

const USERS_PER_PAGE = 25;

function getSafeOffset(value?: string) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return Math.floor(parsed / USERS_PER_PAGE) * USERS_PER_PAGE;
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string; offset?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (user.publicMetadata?.role !== "admin") redirect("/dashboard");

  const params = await searchParams;
  const query = params.query?.trim().slice(0, 100) ?? "";
  const offset = getSafeOffset(params.offset);

  const client = await clerkClient();
  const result = await client.users.getUserList({
    limit: USERS_PER_PAGE,
    offset,
    orderBy: "-created_at",
    ...(query ? { query } : {}),
  });

  if (result.totalCount > 0 && offset >= result.totalCount) {
    const lastOffset =
      Math.floor((result.totalCount - 1) / USERS_PER_PAGE) * USERS_PER_PAGE;
    const safeParams = new URLSearchParams({
      ...(query ? { query } : {}),
      offset: String(lastOffset),
    });
    redirect(`/admin/users?${safeParams}`);
  }

  const users = result.data.map((account) => ({
    id: account.id,
    name:
      account.fullName ||
      account.username ||
      account.primaryEmailAddress?.emailAddress ||
      "Unnamed account",
    email: account.primaryEmailAddress?.emailAddress ?? "No email address",
    phone: account.primaryPhoneNumber?.phoneNumber ?? "—",
    imageUrl: account.imageUrl,
    role:
      account.publicMetadata?.role ??
      account.unsafeMetadata?.role ??
      "player",
    createdAt: account.createdAt,
    lastSignInAt: account.lastSignInAt,
  }));

  const totalPages = Math.ceil(result.totalCount / USERS_PER_PAGE);
  const currentPage = Math.floor(offset / USERS_PER_PAGE) + 1;
  const firstResult = result.totalCount === 0 ? 0 : offset + 1;
  const lastResult = Math.min(offset + users.length, result.totalCount);

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-40 flex h-20 items-center justify-between border-b border-zinc-800 bg-[#0C1114]/90 px-6 pl-16 backdrop-blur-xl lg:px-8">
          <div>
            <p className="text-sm font-bold text-white">User Management</p>
            <p className="text-xs text-zinc-500">Review platform accounts and account activity</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden rounded-lg border border-[#B7F34A]/20 bg-[#B7F34A]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#B7F34A] sm:block">
              {result.totalCount.toLocaleString()} Accounts
            </span>
            <UserButton />
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Platform Directory
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">Users</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Search account profiles, check assigned roles, and review recent activity.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Total Accounts</p>
              <p className="mt-2 text-2xl font-black text-white">{result.totalCount.toLocaleString()}</p>
              <p className="mt-1 text-xs text-zinc-500">Across the platform</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Results on This Page</p>
              <p className="mt-2 text-2xl font-black text-[#B7F34A]">{users.length}</p>
              <p className="mt-1 text-xs text-zinc-500">Newest accounts appear first</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Current Page</p>
              <p className="mt-2 text-2xl font-black text-white">{totalPages ? `${currentPage} / ${totalPages}` : "—"}</p>
              <p className="mt-1 text-xs text-zinc-500">25 accounts per page</p>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820]">
            <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-bold text-white">Account Directory</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  {firstResult}-{lastResult} of {result.totalCount.toLocaleString()} accounts
                  {query ? ` matching “${query}”` : ""}
                </p>
              </div>
              <form action="/admin/users" method="get" className="flex w-full gap-2 sm:max-w-md">
                <input
                  type="search"
                  name="query"
                  defaultValue={query}
                  placeholder="Search name, email, phone, or ID"
                  className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-[#0C1114] px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#B7F34A] focus:outline-none"
                />
                <button type="submit" className="rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]">
                  Search
                </button>
                {query && (
                  <Link href="/admin/users" className="inline-flex items-center rounded-xl border border-zinc-700 px-3 py-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500">
                    Clear
                  </Link>
                )}
              </form>
            </div>

            <AdminUsersTable users={users} />

            <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-4">
              <p className="text-xs text-zinc-500">
                Page {totalPages ? currentPage : 0} of {totalPages}
              </p>
              <div className="flex gap-2">
                {offset > 0 && (
                  <Link
                    href={`/admin/users?${new URLSearchParams({
                      ...(query ? { query } : {}),
                      offset: String(offset - USERS_PER_PAGE),
                    })}`}
                    className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#B7F34A]/60 hover:text-white"
                  >
                    Previous
                  </Link>
                )}
                {offset + USERS_PER_PAGE < result.totalCount && (
                  <Link
                    href={`/admin/users?${new URLSearchParams({
                      ...(query ? { query } : {}),
                      offset: String(offset + USERS_PER_PAGE),
                    })}`}
                    className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#B7F34A]/60 hover:text-white"
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
