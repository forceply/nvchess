import { useContext } from "react";
import TournamentsContext from "../context/TournamentsContext";
import MatchItem from "./MatchItem";

import { groupRoundByMatch, matchTitle } from "../utils/broadcastTeams";
import Card from "./shared/Card";
import { useRouter } from "next/navigation";
import { FaBackward } from "react-icons/fa";

function MatchesList({ tour_id, round_id }: { tour_id?: string; round_id?: string }) {
  const { gamesPGN, gameIndex, curTournament, curRound, curMatch,roundError,roundSnapshot,fetchRoundGames } = useContext(TournamentsContext);
  const router = useRouter();

  const effectiveRoundId = round_id || curRound;

  if(roundError&&!roundSnapshot)return <div className="nv-empty"><p role="status">{roundError}</p><button onClick={()=>fetchRoundGames(effectiveRoundId,tour_id||curTournament)}>Try again</button></div>;
  if(!roundSnapshot)return <p role="status">Loading games…</p>;
  if (!gamesPGN || gamesPGN.length === 0) {
    return (
      <Card>
        <div className="grid place-items-center">
          <p className="mb-4">There are currently no games in this round</p>
          <button
            onClick={() => router.back()}
            className="nv-action nv-action-primary"
          >
            <FaBackward className="mr-2" />
            <span>Go Back</span>
          </button>
        </div>
      </Card>
    );
  }

  const grouped = groupRoundByMatch(gamesPGN);

  const rows: { key: string; title: string; live: boolean }[] = grouped.matches.map(
    (m) => ({ key: m.key, title: matchTitle(m), live: m.live })
  );
  if (grouped.ungroupedIndexes.length > 0) {
    rows.push({
      key: "ungrouped",
      title: `Ungrouped boards (${grouped.ungroupedIndexes.length})`,
      live: false,
    });
  }

  // Focus preservation: prefer the explicitly selected match (set when a
  // match page mounts), so returning from inside match #4 re-focuses row 4
  // even when no game was opened there. Fall back to the match holding
  // gameIndex, then to the first row. Only trust state for the current round.
  let targetMatch = 0;
  const sameRound = curRound === effectiveRoundId;
  if (sameRound && curMatch != null && curMatch >= 0 && curMatch < rows.length) {
    targetMatch = curMatch;
  } else if (
    sameRound &&
    typeof gameIndex === "number" &&
    gameIndex >= 0 &&
    gameIndex < gamesPGN.length
  ) {
    const containing = grouped.matches.findIndex((m) =>
      m.boardIndexes.includes(gameIndex)
    );
    if (containing >= 0) {
      targetMatch = containing;
    } else if (grouped.ungroupedIndexes.includes(gameIndex)) {
      targetMatch = grouped.matches.length;
    }
  }

  // Live updates can change the row count; never focus a row that no
  // longer exists — fall back to the first row.
  const safeTarget = targetMatch < rows.length ? targetMatch : 0;

  return (
    <div className="nv-list" role="list">
      {rows.map((row, i) => {
        return (
          <div role="listitem" key={row.key}><MatchItem
            match_id={i}
            title={row.title}
            live={row.live}
            tour_id={tour_id}
            round_id={effectiveRoundId}
            focus={sameRound&&curMatch!==null&&i === safeTarget}
          /></div>
        );
      })}
    </div>
  );
}

export default MatchesList;
