import { useEffect, useState } from "react";
import api from "../api/client";

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [blockedUserIds, setBlockedUserIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("admin_blocked_users") || "[]");
    } catch {
      return [];
    }
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/users');
      const serverUsers = res.data.users || [];
      setUsers(
        serverUsers.map((user) =>
          blockedUserIds.includes(user.id)
            ? { ...user, trustScore: 0, blocked: true }
            : { ...user, blocked: false }
        )
      );
    } catch (err) {
      console.error('fetchUsers error', err);
      setError('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, [blockedUserIds]);

  useEffect(() => {
    try {
      localStorage.setItem("admin_blocked_users", JSON.stringify(blockedUserIds));
    } catch (err) {
      console.warn("Failed to persist blocked users", err);
    }
  }, [blockedUserIds]);

  const blockUser = async (id) => {
    if (!confirm('Block user?')) return;
    try {
      await api.post(`/admin/user/${id}/block`, { reason: 'blocked via admin UI' });
      setBlockedUserIds((current) => (current.includes(id) ? current : [...current, id]));
    } catch (err) { console.error(err); alert('Failed to block'); }
  };

  if (loading) return <div>Loading users...</div>;
  if (error) return <div className="text-red-500">{error}</div>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">Users</h2>
      <div className="overflow-auto">
        <table className="w-full table-auto">
          <thead>
            <tr className="text-left">
              <th className="p-2">Name</th>
              <th>Email</th>
              <th>Trust Score</th>
              <th>Role</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-t">
                <td className="p-2">{u.name}</td>
                <td>{u.email}</td>
                <td>{u.trustScore}</td>
                <td>{u.role}</td>
                <td>
                  {u.blocked ? (
                    <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">Blocked</span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">Active</span>
                  )}
                </td>
                <td>
                  <button onClick={() => blockUser(u.id)} className="px-2 py-1 bg-red-600 text-white rounded disabled:opacity-50" disabled={u.blocked}>
                    {u.blocked ? 'Blocked' : 'Block'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
