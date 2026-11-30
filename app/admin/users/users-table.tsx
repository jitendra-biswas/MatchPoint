import Image from "next/image";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  imageUrl: string;
  role: unknown;
  createdAt: number;
  lastSignInAt: number | null;
}

function formatDate(timestamp: number | null) {
  if (!timestamp) return "Never";

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
  }).format(new Date(timestamp));
}

function formatRole(role: unknown) {
  if (typeof role !== "string") return "Player";
  if (role.toLowerCase() === "futsal_owner" || role.toLowerCase() === "owner") {
    return "Venue Owner";
  }

  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}

export default function AdminUsersTable({ users }: { users: AdminUser[] }) {
  if (users.length === 0) {
    return (
      <div className="px-5 py-16 text-center">
        <h3 className="text-sm font-bold text-zinc-200">No users found</h3>
        <p className="mt-1 text-xs text-zinc-500">Try another search term.</p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#0C1114] text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-5 py-4">User</th>
              <th className="px-5 py-4">Role</th>
              <th className="px-5 py-4">Contact</th>
              <th className="px-5 py-4">Joined</th>
              <th className="px-5 py-4">Last Sign In</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {users.map((user) => (
              <tr key={user.id} className="transition hover:bg-white/[0.02]">
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    {user.imageUrl ? (
                      <Image src={user.imageUrl} alt="" width={38} height={38} unoptimized className="h-10 w-10 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700 bg-[#1A252E] text-sm font-bold text-[#B7F34A]">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-zinc-100">{user.name}</p>
                      <p className="max-w-56 truncate text-[10px] text-zinc-500">{user.id}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <span className="rounded-full border border-[#B7F34A]/20 bg-[#B7F34A]/10 px-2.5 py-1 text-[10px] font-bold text-[#B7F34A]">
                    {formatRole(user.role)}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <p className="text-xs text-zinc-200">{user.email}</p>
                  <p className="mt-1 text-[10px] text-zinc-500">{user.phone}</p>
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-xs text-zinc-400">{formatDate(user.createdAt)}</td>
                <td className="whitespace-nowrap px-5 py-4 text-xs text-zinc-400">{formatDate(user.lastSignInAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-zinc-800 md:hidden">
        {users.map((user) => (
          <article key={user.id} className="space-y-4 p-5">
            <div className="flex items-center gap-3">
              {user.imageUrl ? (
                <Image src={user.imageUrl} alt="" width={40} height={40} unoptimized className="h-10 w-10 rounded-full object-cover" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700 bg-[#1A252E] text-sm font-bold text-[#B7F34A]">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-zinc-100">{user.name}</p>
                <p className="truncate text-xs text-zinc-500">{user.email}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><p className="text-zinc-500">Role</p><p className="mt-1 text-[#B7F34A]">{formatRole(user.role)}</p></div>
              <div><p className="text-zinc-500">Phone</p><p className="mt-1 text-zinc-300">{user.phone}</p></div>
              <div><p className="text-zinc-500">Joined</p><p className="mt-1 text-zinc-300">{formatDate(user.createdAt)}</p></div>
              <div><p className="text-zinc-500">Last sign in</p><p className="mt-1 text-zinc-300">{formatDate(user.lastSignInAt)}</p></div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
