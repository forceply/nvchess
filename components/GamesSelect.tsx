import { useEffect, useContext, useState } from "react";
import TournamentsContext from "../context/TournamentsContext";
import { gameTitle } from "../utils/parsePGN";

function GamesSelect({ gameIndex, selectHandler }) {
  const { gamesPGN } = useContext(TournamentsContext);
  const [gamesOptions, setGamesOptions] = useState([
    { value: 0, label: "No games yet" },
  ]);

  useEffect(() => {
    if (gamesPGN && gamesPGN.length > 0)
      setGamesOptions(
        gamesPGN.map((game, i) => {
          return { value: i, label: gameTitle(game) };
        })
      );
  }, [gamesPGN]);

  return (
    <select
      className="select w-full sm:text-xl lg:text-2xl"
      value={gameIndex}
      onChange={selectHandler}
      tabIndex={0}
    >
      {gamesOptions.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );
}

export default GamesSelect;
