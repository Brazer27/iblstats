"use client"

import React, { useEffect, useState } from "react"

type Player = {
  id: number
  full_name: string
  team_id?: number
  jersey_number?: number
  position?: string
}

type Game = {
  id: number
  date: string
  home_team_id: number
  away_team_id: number
  home_score?: number | null
  away_score?: number | null
  season?: string | null
}

type PlayerStatInput = {
  player_id: number | null
  team_id: number | null
  mins: number
  pts: number
  fg: number
  fg_att: number
  twop: number
  twop_att: number
  tp: number
  tp_att: number
  ft: number
  ft_att: number
  oreb: number
  dreb: number
  reb: number
  ast: number
  turnovers: number
  stl: number
  blk: number
  pf: number
  plus_minus: number
  // optional display fields
  player_name?: string
}

function numberOrZero(v: any) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

// default stat row
function emptyStat(player?: Player, teamId?: number): PlayerStatInput {
  return {
    player_id: player ? player.id : null,
    team_id: teamId ?? null,
    mins: 0,
    pts: 0,
    fg: 0,
    fg_att: 0,
    twop: 0,
    twop_att: 0,
    tp: 0,
    tp_att: 0,
    ft: 0,
    ft_att: 0,
    oreb: 0,
    dreb: 0,
    reb: 0,
    ast: 0,
    turnovers: 0,
    stl: 0,
    blk: 0,
    pf: 0,
    plus_minus: 0,
    player_name: player?.full_name
  }
}

export default function AdminGamePage({ params }: { params: { id: string } }) {
  const gameId = Number(params.id)

  const [game, setGame] = useState<Game | null>(null)
  const [homeRoster, setHomeRoster] = useState<Player[]>([])
  const [awayRoster, setAwayRoster] = useState<Player[]>([])
  const [homeRows, setHomeRows] = useState<PlayerStatInput[]>([])
  const [awayRows, setAwayRows] = useState<PlayerStatInput[]>([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adminKey, setAdminKey] = useState<string>(() => {
    // try sessionStorage first
    try {
      return typeof window !== "undefined" ? sessionStorage.getItem("adminKey") ?? "" : ""
    } catch {
      return ""
    }
  })

  // fetch game info + rosters
  useEffect(() => {
    async function load() {
      setLoading(true)
      setError(null)
      try {
        // fetch game
        const gRes = await fetch(`/api/public/games/${gameId}`)
        const gJson = await gRes.json()
        if (!gRes.ok) throw new Error(gJson?.error?.message ?? gJson?.error ?? "Failed fetch game")
        const gameData: Game = gJson.game
        setGame(gameData)

        // fetch rosters
        const homeResp = await fetch(`/api/public/teams/${gameData.home_team_id}`)
        const homeJson = await homeResp.json()
        if (!homeResp.ok) throw new Error(homeJson?.error?.message ?? homeJson?.error ?? "Failed home team")
        const homePlayers = homeJson.roster ?? []
        setHomeRoster(homePlayers)

        const awayResp = await fetch(`/api/public/teams/${gameData.away_team_id}`)
        const awayJson = await awayResp.json()
        if (!awayResp.ok) throw new Error(awayJson?.error?.message ?? awayJson?.error ?? "Failed away team")
        const awayPlayers = awayJson.roster ?? []
        setAwayRoster(awayPlayers)

        // initialize rows from roster
        setHomeRows(homePlayers.map((p: Player) => emptyStat(p, gameData.home_team_id)))
        setAwayRows(awayPlayers.map((p: Player) => emptyStat(p, gameData.away_team_id)))

        setMessage(null)
      } catch (err: any) {
        setError(err?.message ?? String(err))
      } finally {
        setLoading(false)
      }
    }

    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId])

  // persist adminKey to sessionStorage
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        if (adminKey) sessionStorage.setItem("adminKey", adminKey)
        else sessionStorage.removeItem("adminKey")
      }
    } catch {
      // ignore
    }
  }, [adminKey])

  // helper to update row
  function updateRow(setRows: React.Dispatch<React.SetStateAction<PlayerStatInput[]>>, idx: number, patch: Partial<PlayerStatInput>) {
    setRows((prev) => {
      const copy = [...prev]
      copy[idx] = { ...copy[idx], ...patch }
      // if oreb/dreb changed update reb automatically (if user didn't set reb)
      if (patch.oreb !== undefined || patch.dreb !== undefined) {
        const o = patch.oreb !== undefined ? patch.oreb : copy[idx].oreb
        const d = patch.dreb !== undefined ? patch.dreb : copy[idx].dreb
        copy[idx].reb = numberOrZero(o) + numberOrZero(d)
      }
      return copy
    })
  }

  function addEmptyRow(setRows: React.Dispatch<React.SetStateAction<PlayerStatInput[]>>, teamId?: number) {
    setRows((prev) => [...prev, emptyStat(undefined, teamId)])
  }

  function removeRow(setRows: React.Dispatch<React.SetStateAction<PlayerStatInput[]>>, index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index))
  }

  // basic validation
  function validateAll(rows: PlayerStatInput[]) {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      if (r.fg > r.fg_att) return `Row ${i + 1}: FG > FG Attempts`
      if (r.tp > r.tp_att) return `Row ${i + 1}: 3P > 3P Attempts`
      if (r.twop > r.twop_att) return `Row ${i + 1}: 2P > 2P Attempts`
      if (r.ft > r.ft_att) return `Row ${i + 1}: FT > FT Attempts`
      if (r.mins < 0 || r.mins > 48) return `Row ${i + 1}: Mins must be 0..48`
      // optionally check player_id present
      if (!r.player_id) return `Row ${i + 1}: Select a player`
    }
    return null
  }

  async function handleSubmit() {
    setError(null)
    setMessage(null)

    if (!adminKey) {
      setError("Admin API Key required (enter in field above).")
      return
    }

    const combined = [...homeRows, ...awayRows]
    // remove rows where everything zero and no player selected (optional)
    const toSubmit = combined.filter((r) => {
      const sum =
        r.mins +
        r.pts +
        r.fg +
        r.fg_att +
        r.twop +
        r.twop_att +
        r.tp +
        r.tp_att +
        r.ft +
        r.ft_att +
        r.oreb +
        r.dreb +
        r.reb +
        r.ast +
        r.turnovers +
        r.stl +
        r.blk +
        r.pf +
        Math.abs(r.plus_minus || 0)
      return (r.player_id !== null && r.team_id !== null && sum > 0) // only submit meaningful rows
    })

    if (toSubmit.length === 0) {
      setError("No stats to submit (all rows are empty).")
      return
    }

    const vErr = validateAll(toSubmit)
    if (vErr) {
      setError(vErr)
      return
    }

    setLoading(true)
    try {
      const resp = await fetch(`/api/admin/games/${gameId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": adminKey
        },
        body: JSON.stringify(toSubmit)
      })
      const json = await resp.json()
      if (!resp.ok) {
        setError(json?.error?.message ?? JSON.stringify(json?.error ?? json))
      } else {
        setMessage(`Submitted ${json.inserted_count ?? toSubmit.length} rows. Home: ${json.home_score ?? "-"} Away: ${json.away_score ?? "-"}`)
        // optionally update local UI (set game scores)
        if (json.home_score !== undefined || json.away_score !== undefined) {
          setGame((g) => (g ? { ...g, home_score: json.home_score, away_score: json.away_score } : g))
        }
      }
    } catch (err: any) {
      setError(err?.message ?? String(err))
    } finally {
      setLoading(false)
    }
  }

  if (loading && !game) {
    return <div className="p-6">Loading...</div>
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Admin — Boxscore Input (Game #{gameId})</h1>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700">Admin API Key (stores in session)</label>
        <div className="flex gap-2 mt-2">
          <input
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            className="border rounded px-3 py-2 w-full"
            placeholder="Paste ADMIN_API_KEY here"
          />
          <button
            onClick={() => {
              setAdminKey("")
              try {
                sessionStorage.removeItem("adminKey")
              } catch {}
            }}
            className="bg-red-500 text-white px-3 rounded"
          >
            Clear
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-1">Your ADMIN_API_KEY is only stored in this browser session (sessionStorage).</p>
      </div>

      {error && (
        <div className="mb-4 text-red-700 bg-red-100 p-3 rounded">
          <strong>Error:</strong> {error}
        </div>
      )}
      {message && (
        <div className="mb-4 text-green-700 bg-green-100 p-3 rounded">
          {message}
        </div>
      )}

      <div className="mb-6">
        <div className="flex gap-4 items-center">
          <div>
            <div className="text-sm text-gray-600">Game</div>
            <div className="font-medium">{game ? `${new Date(game.date).toLocaleString()} — Game ${game.id}` : "—"}</div>
          </div>
          <div className="ml-6">
            <div className="text-sm text-gray-600">Score</div>
            <div className="font-medium">
              {game ? `${game.home_score ?? "-"} : ${game.away_score ?? "-"}` : "-"}
            </div>
          </div>
          <div className="ml-auto text-sm text-gray-500">Season: {game?.season ?? "-"}</div>
        </div>
      </div>

      {/* HOME TEAM */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-2">Home Team</h2>
        <div className="mb-2 flex gap-2">
          <button
            onClick={() => addEmptyRow(setHomeRows, game?.home_team_id)}
            className="bg-blue-600 text-white px-3 py-1 rounded"
          >
            Add Row
          </button>
          <button
            onClick={() => {
              // quick fill names from roster if empty
              setHomeRows((prev) =>
                prev.map((r, i) => (r.player_id ? r : { ...r, player_id: homeRoster[i]?.id ?? null, player_name: homeRoster[i]?.full_name }))
              )
            }}
            className="bg-gray-200 px-3 py-1 rounded"
          >
            Fill from roster
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm table-auto border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="border px-2 py-1 text-left">#</th>
                <th className="border px-2 py-1 text-left">Player</th>
                <th className="border px-2 py-1">Mins</th>
                <th className="border px-2 py-1">Pts</th>
                <th className="border px-2 py-1">FG</th>
                <th className="border px-2 py-1">FGA</th>
                <th className="border px-2 py-1">2P</th>
                <th className="border px-2 py-1">2PA</th>
                <th className="border px-2 py-1">3P</th>
                <th className="border px-2 py-1">3PA</th>
                <th className="border px-2 py-1">FT</th>
                <th className="border px-2 py-1">FTA</th>
                <th className="border px-2 py-1">OREB</th>
                <th className="border px-2 py-1">DREB</th>
                <th className="border px-2 py-1">REB</th>
                <th className="border px-2 py-1">AST</th>
                <th className="border px-2 py-1">TO</th>
                <th className="border px-2 py-1">STL</th>
                <th className="border px-2 py-1">BLK</th>
                <th className="border px-2 py-1">PF</th>
                <th className="border px-2 py-1">+/-</th>
                <th className="border px-2 py-1">Actions</th>
              </tr>
            </thead>
            <tbody>
              {homeRows.map((r, idx) => (
                <tr key={idx} className="odd:bg-white even:bg-gray-50">
                  <td className="border px-2 py-1 text-left">{idx + 1}</td>
                  <td className="border px-2 py-1">
                    <select
                      value={r.player_id ?? ""}
                      onChange={(e) => {
                        const pid = e.target.value ? Number(e.target.value) : null
                        const player = homeRoster.find((p) => p.id === pid)
                        updateRow(setHomeRows, idx, { player_id: pid, player_name: player?.full_name ?? undefined })
                      }}
                      className="w-48 border px-2 py-1"
                    >
                      <option value="">— select player —</option>
                      {homeRoster.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} {p.jersey_number ? `(#${p.jersey_number})` : ""}
                        </option>
                      ))}
                    </select>
                    <div className="text-xs text-gray-500">{r.player_name ?? ""}</div>
                  </td>

                  {/* numeric inputs */}
                  <td className="border px-1 py-1"><input className="w-16 px-1" type="number" min={0} max={48} value={r.mins} onChange={(e) => updateRow(setHomeRows, idx, { mins: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-16 px-1" type="number" min={0} value={r.pts} onChange={(e) => updateRow(setHomeRows, idx, { pts: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.fg} onChange={(e) => updateRow(setHomeRows, idx, { fg: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.fg_att} onChange={(e) => updateRow(setHomeRows, idx, { fg_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.twop} onChange={(e) => updateRow(setHomeRows, idx, { twop: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.twop_att} onChange={(e) => updateRow(setHomeRows, idx, { twop_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.tp} onChange={(e) => updateRow(setHomeRows, idx, { tp: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.tp_att} onChange={(e) => updateRow(setHomeRows, idx, { tp_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.ft} onChange={(e) => updateRow(setHomeRows, idx, { ft: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.ft_att} onChange={(e) => updateRow(setHomeRows, idx, { ft_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.oreb} onChange={(e) => updateRow(setHomeRows, idx, { oreb: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.dreb} onChange={(e) => updateRow(setHomeRows, idx, { dreb: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1 bg-gray-50" type="number" min={0} value={r.reb} onChange={(e) => updateRow(setHomeRows, idx, { reb: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.ast} onChange={(e) => updateRow(setHomeRows, idx, { ast: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.turnovers} onChange={(e) => updateRow(setHomeRows, idx, { turnovers: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.stl} onChange={(e) => updateRow(setHomeRows, idx, { stl: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.blk} onChange={(e) => updateRow(setHomeRows, idx, { blk: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.pf} onChange={(e) => updateRow(setHomeRows, idx, { pf: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-16 px-1" type="number" value={r.plus_minus} onChange={(e) => updateRow(setHomeRows, idx, { plus_minus: numberOrZero(e.target.value) })} /></td>

                  <td className="border px-2 py-1">
                    <button onClick={() => removeRow(setHomeRows, idx)} className="text-sm text-red-600">Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* AWAY TEAM */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-2">Away Team</h2>
        <div className="mb-2 flex gap-2">
          <button
            onClick={() => addEmptyRow(setAwayRows, game?.away_team_id)}
            className="bg-blue-600 text-white px-3 py-1 rounded"
          >
            Add Row
          </button>
          <button
            onClick={() => {
              setAwayRows((prev) =>
                prev.map((r, i) => (r.player_id ? r : { ...r, player_id: awayRoster[i]?.id ?? null, player_name: awayRoster[i]?.full_name }))
              )
            }}
            className="bg-gray-200 px-3 py-1 rounded"
          >
            Fill from roster
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm table-auto border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="border px-2 py-1 text-left">#</th>
                <th className="border px-2 py-1 text-left">Player</th>
                <th className="border px-2 py-1">Mins</th>
                <th className="border px-2 py-1">Pts</th>
                <th className="border px-2 py-1">FG</th>
                <th className="border px-2 py-1">FGA</th>
                <th className="border px-2 py-1">2P</th>
                <th className="border px-2 py-1">2PA</th>
                <th className="border px-2 py-1">3P</th>
                <th className="border px-2 py-1">3PA</th>
                <th className="border px-2 py-1">FT</th>
                <th className="border px-2 py-1">FTA</th>
                <th className="border px-2 py-1">OREB</th>
                <th className="border px-2 py-1">DREB</th>
                <th className="border px-2 py-1">REB</th>
                <th className="border px-2 py-1">AST</th>
                <th className="border px-2 py-1">TO</th>
                <th className="border px-2 py-1">STL</th>
                <th className="border px-2 py-1">BLK</th>
                <th className="border px-2 py-1">PF</th>
                <th className="border px-2 py-1">+/-</th>
                <th className="border px-2 py-1">Actions</th>
              </tr>
            </thead>
            <tbody>
              {awayRows.map((r, idx) => (
                <tr key={idx} className="odd:bg-white even:bg-gray-50">
                  <td className="border px-2 py-1 text-left">{idx + 1}</td>
                  <td className="border px-2 py-1">
                    <select
                      value={r.player_id ?? ""}
                      onChange={(e) => {
                        const pid = e.target.value ? Number(e.target.value) : null
                        const player = awayRoster.find((p) => p.id === pid)
                        updateRow(setAwayRows, idx, { player_id: pid, player_name: player?.full_name ?? undefined })
                      }}
                      className="w-48 border px-2 py-1"
                    >
                      <option value="">— select player —</option>
                      {awayRoster.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} {p.jersey_number ? `(#${p.jersey_number})` : ""}
                        </option>
                      ))}
                    </select>
                    <div className="text-xs text-gray-500">{r.player_name ?? ""}</div>
                  </td>

                  {/* numeric inputs */}
                  <td className="border px-1 py-1"><input className="w-16 px-1" type="number" min={0} max={48} value={r.mins} onChange={(e) => updateRow(setAwayRows, idx, { mins: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-16 px-1" type="number" min={0} value={r.pts} onChange={(e) => updateRow(setAwayRows, idx, { pts: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.fg} onChange={(e) => updateRow(setAwayRows, idx, { fg: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.fg_att} onChange={(e) => updateRow(setAwayRows, idx, { fg_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.twop} onChange={(e) => updateRow(setAwayRows, idx, { twop: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.twop_att} onChange={(e) => updateRow(setAwayRows, idx, { twop_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.tp} onChange={(e) => updateRow(setAwayRows, idx, { tp: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.tp_att} onChange={(e) => updateRow(setAwayRows, idx, { tp_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.ft} onChange={(e) => updateRow(setAwayRows, idx, { ft: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.ft_att} onChange={(e) => updateRow(setAwayRows, idx, { ft_att: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.oreb} onChange={(e) => updateRow(setAwayRows, idx, { oreb: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.dreb} onChange={(e) => updateRow(setAwayRows, idx, { dreb: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1 bg-gray-50" type="number" min={0} value={r.reb} onChange={(e) => updateRow(setAwayRows, idx, { reb: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.ast} onChange={(e) => updateRow(setAwayRows, idx, { ast: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.turnovers} onChange={(e) => updateRow(setAwayRows, idx, { turnovers: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.stl} onChange={(e) => updateRow(setAwayRows, idx, { stl: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.blk} onChange={(e) => updateRow(setAwayRows, idx, { blk: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-12 px-1" type="number" min={0} value={r.pf} onChange={(e) => updateRow(setAwayRows, idx, { pf: numberOrZero(e.target.value) })} /></td>
                  <td className="border px-1 py-1"><input className="w-16 px-1" type="number" value={r.plus_minus} onChange={(e) => updateRow(setAwayRows, idx, { plus_minus: numberOrZero(e.target.value) })} /></td>

                  <td className="border px-2 py-1">
                    <button onClick={() => removeRow(setAwayRows, idx)} className="text-sm text-red-600">Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex gap-3">
        <button
          onClick={handleSubmit}
          className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
          disabled={loading}
        >
          {loading ? "Submitting..." : "Submit Boxscore"}
        </button>

        <button
          onClick={() => {
            // quick reset rows to roster defaults
            setHomeRows(homeRoster.map((p) => emptyStat(p, game?.home_team_id)))
            setAwayRows(awayRoster.map((p) => emptyStat(p, game?.away_team_id)))
            setMessage(null)
            setError(null)
          }}
          className="bg-gray-200 px-4 py-2 rounded"
        >
          Reset
        </button>
      </div>

      <div className="mt-8 text-xs text-gray-500">
        Tips: gunakan <strong>Fill from roster</strong> untuk cepat isi pemain. Hanya baris yang berisi angka (tidak kosong) akan disubmit.
      </div>
    </div>
  )
}