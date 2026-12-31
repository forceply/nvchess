import KeyboardHelp from "../../components/KeyboardHelp";
import Link from "next/link";
export default function AboutPage(){
 return <section className="nv-event-hub"><h1 className="nv-page-title">About NVChess</h1>
 <p>Follow the world's chess tournaments, with accessible boards, moves, clocks and results. No account needed.</p>
 <p>NVChess brings public broadcasts from <a href="https://lichess.org/broadcast">Lichess</a> and <a href="https://www.chess.com/events">Chess.com</a> into one keyboard- and screen-reader-first workspace, with game-linked personal analysis. Published results are attributed to their source. Experimental or unavailable results are identified separately.</p>
 <p>Built as part of <a href="https://forceply.com">ForcePly</a>. NVChess is free and open source, GPL-3.0-or-later. This protected beta is for testing; physical assistive technology qualification is ongoing.</p>
 <ul><li><a href="https://github.com/forceply/nvchess">Application source and license</a></li><li><a href="/stockfish/SOURCE.md">Corresponding Stockfish engine source and build instructions</a></li><li><a href="https://github.com/forceply/nvchess/blob/beta/THIRD_PARTY_NOTICES.md">Third-party notices</a></li></ul>
 <section id="keyboard-shortcuts"><KeyboardHelp/></section><Link prefetch={false} href="/">Browse broadcasts</Link></section>;
}
