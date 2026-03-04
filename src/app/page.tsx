export default function Page() {
  return (
    <main style={{ padding: 24, fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif" }}>
      <h1 style={{ fontSize: 28, marginBottom: 8 }}>IBL Stats (Dev)</h1>
      <p style={{ marginBottom: 12 }}>
        Aplikasi dev Next.js kamu berjalan. Gunakan link di bawah untuk menuju halaman admin atau API test.
      </p>

      <ul>
        <li><a href="/admin/games/1">Admin — Boxscore Input (contoh: /admin/games/1)</a></li>
        <li><a href="/api/public/leaderboard">API — Leaderboard (GET /api/public/leaderboard)</a></li>
        <li><a href="/api/public/players/1">API — Player detail (contoh: /api/public/players/1)</a></li>
      </ul>

      <p style={{ marginTop: 16, color: "#666" }}>
        Jika halaman admin tidak menampilkan data: pastikan game dengan id=1 sudah dibuat via <code>POST /api/admin/games</code> dan pemain sudah di-seed.
      </p>
    </main>
  )
}