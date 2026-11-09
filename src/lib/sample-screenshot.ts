/**
 * Draws a fake Sleeper-style orphan roster (owned players plus owned and traded-away picks) on a
 * canvas and returns it as a JPEG data URL. Used by the importer's "load sample" demo action.
 * Browser-only; returns null if a 2D canvas context is unavailable.
 */
export function drawSampleRosterScreenshot(): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = 1170;
  canvas.height = 2050;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Dark theme like Sleeper
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header bar
  ctx.fillStyle = "#1F2937";
  ctx.fillRect(0, 0, canvas.width, 140);
  ctx.fillStyle = "#F3F4F6";
  ctx.font = "bold 44px sans-serif";
  ctx.fillText("Orphan Team #1 - Roster & Picks", 50, 90);

  // Starters section header
  ctx.fillStyle = "#374151";
  ctx.fillRect(0, 160, canvas.width, 60);
  ctx.fillStyle = "#9CA3AF";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText("ACTIVE ROSTER", 50, 202);

  // Player entries
  const demoPlayers = [
    { pos: "QB", name: "C.J. Stroud", age: "23", team: "HOU" },
    { pos: "RB", name: "Bijan Robinson", age: "22", team: "ATL" },
    { pos: "RB", name: "Breece Hall", age: "23", team: "NYJ" },
    { pos: "WR", name: "Ja'Marr Chase", age: "24", team: "CIN" },
    { pos: "WR", name: "CeeDee Lamb", age: "25", team: "DAL" },
    { pos: "WR", name: "Malik Nabers", age: "21", team: "NYG" },
    { pos: "TE", name: "Trey McBride", age: "24", team: "ARI" },
    { pos: "QB", name: "Jordan Love", age: "25", team: "GB" },
    { pos: "RB", name: "Kyren Williams", age: "24", team: "LAR" },
    { pos: "WR", name: "Garrett Wilson", age: "24", team: "NYJ" },
    { pos: "WR", name: "Drake London", age: "23", team: "ATL" },
    { pos: "TE", name: "Brock Bowers", age: "22", team: "LV" },
  ];

  let y = 260;
  demoPlayers.forEach((p, idx) => {
    ctx.fillStyle = idx % 2 === 0 ? "#182234" : "#111827";
    ctx.fillRect(30, y - 40, canvas.width - 60, 80);

    ctx.fillStyle = p.pos === "QB" ? "#EF4444" : p.pos === "RB" ? "#10B981" : p.pos === "WR" ? "#3B82F6" : "#F59E0B";
    ctx.fillRect(50, y - 28, 70, 56);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.pos, 85, y + 10);
    ctx.textAlign = "left";

    ctx.fillStyle = "#F9FAFB";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(p.name, 150, y + 8);

    ctx.fillStyle = "#9CA3AF";
    ctx.font = "26px sans-serif";
    ctx.fillText(`${p.team} · Age ${p.age}`, 650, y + 8);

    y += 95;
  });

  // Draft picks section
  ctx.fillStyle = "#374151";
  ctx.fillRect(0, y + 20, canvas.width, 60);
  ctx.fillStyle = "#9CA3AF";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText("FUTURE DRAFT CAPITAL", 50, y + 62);
  y += 120;

  const demoPicks = [
    { text: "2025 Round 1 (1.02)", sub: "Own pick", isTradedAway: false },
    { text: "2025 Round 2 - Traded to @CommissionerDave", sub: "Traded to @CommissionerDave", isTradedAway: true },
    { text: "2025 Round 1 (1.09) from @ManagerBob", sub: "from @ManagerBob (Owned)", isTradedAway: false },
    { text: "2025 Round 2", sub: "Team A 2nd (Multi-team)", isTradedAway: false },
    { text: "2025 Round 2", sub: "Team B 2nd (Multi-team)", isTradedAway: false },
    { text: "2026 Round 1", sub: "Own pick", isTradedAway: false },
  ];

  demoPicks.forEach((pick, idx) => {
    ctx.fillStyle = idx % 2 === 0 ? "#1e293b" : "#0f172a";
    ctx.fillRect(30, y - 40, canvas.width - 60, 75);

    // Pick badge color: Purple for owned, Muted Gray/Red border for traded away
    ctx.fillStyle = pick.isTradedAway ? "#475569" : "#8B5CF6";
    ctx.fillRect(50, y - 25, 90, 50);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PICK", 95, y + 10);
    ctx.textAlign = "left";

    ctx.fillStyle = pick.isTradedAway ? "#F87171" : "#E0E7FF";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText(pick.text, 170, y + 8);

    if (pick.isTradedAway) {
      ctx.fillStyle = "#EF4444";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText("[TRADED OUT]", 920, y + 8);
    }

    y += 85;
  });

  // Taxi Squad section with picks and developmental players
  ctx.fillStyle = "#374151";
  ctx.fillRect(0, y + 20, canvas.width, 60);
  ctx.fillStyle = "#9CA3AF";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText("TAXI SQUAD & TRADED PICKS", 50, y + 62);
  y += 110;

  const taxiItems = [
    { type: "PICK", name: "2025 Round 3 (3.04)", isTradedAway: false },
    { type: "PLAYER", pos: "WR", name: "Ricky Pearsall", team: "SF", age: "24", isTradedAway: false },
    { type: "PICK", name: "2026 Round 3 - Traded to @TradePartner", isTradedAway: true },
  ];

  taxiItems.forEach((item, idx) => {
    ctx.fillStyle = idx % 2 === 0 ? "#1e293b" : "#0f172a";
    ctx.fillRect(30, y - 40, canvas.width - 60, 75);

    if (item.type === "PICK") {
      ctx.fillStyle = item.isTradedAway ? "#475569" : "#8B5CF6";
      ctx.fillRect(50, y - 25, 90, 50);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 24px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PICK", 95, y + 10);
      ctx.textAlign = "left";

      ctx.fillStyle = item.isTradedAway ? "#F87171" : "#E0E7FF";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText(item.name, 170, y + 8);

      if (item.isTradedAway) {
        ctx.fillStyle = "#EF4444";
        ctx.font = "bold 22px sans-serif";
        ctx.fillText("[TRADED OUT]", 920, y + 8);
      }
    } else {
      ctx.fillStyle = "#3B82F6";
      ctx.fillRect(50, y - 25, 70, 50);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 26px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(item.pos!, 85, y + 10);
      ctx.textAlign = "left";

      ctx.fillStyle = "#F9FAFB";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText(item.name, 150, y + 8);

      ctx.fillStyle = "#9CA3AF";
      ctx.font = "24px sans-serif";
      ctx.fillText(`${item.team} · Age ${item.age}`, 650, y + 8);
    }

    y += 85;
  });

  return canvas.toDataURL("image/jpeg", 0.88);
}
