export default function OnlineUsers({ users = [] }) {
    return (
        <section className="doc-online">
            <h2>Online now ({users.length})</h2>
            {users.length === 0 && <p>No one else is online</p>}
            <ul>
                {users.map((user) => (
                    <li key={user.id}>
                        <span className="doc-avatar">{user.name?.[0]?.toUpperCase() || "U"}</span>
                        <span>{user.name || "User"}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
