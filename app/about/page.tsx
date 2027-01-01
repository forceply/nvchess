import KeyboardHelp from "../../components/KeyboardHelp";
import Link from "next/link";
import { StaticChessboard } from "gigaboard/server";
import { brown } from "gigaboard/themes/brown";
import { FaArrowRight,FaChessBoard,FaCodeBranch,FaHeadphones,FaKeyboard,FaSlidersH,FaTrophy } from "react-icons/fa";

export const metadata={title:"About NVChess",description:"Accessible live chess broadcasts, personal analysis, and historic tournament games."};

const features=[
 {title:"Follow the game",icon:FaTrophy,text:"Browse live, upcoming and archived broadcasts. Follow reported moves, clocks and results in one place."},
 {title:"Read every square",icon:FaChessBoard,text:"Explore a real chessboard by keyboard or touch, with concise square and piece labels, large controls and contrasting themes."},
 {title:"Explore your own ideas",icon:FaCodeBranch,text:"Review a game, create personal variations and use Stockfish analysis, without changing the official broadcast line."},
 {title:"Make it yours",icon:FaSlidersH,text:"Choose piece names or letters, phonetic coordinates, board colors, move announcements and sounds."},
] as const;

export default function AboutPage(){
 return <article className="nv-about">
  <header className="nv-about-hero">
   <div className="nv-about-intro">
    <p className="nv-about-kicker">Accessible chess broadcasts</p>
    <h1>Follow chess.<br/>Without barriers.</h1>
    <p className="nv-about-lede">Live tournaments, historic games and analysis, designed around the needs of blind and visually impaired chess players.</p>
    <div className="nv-about-actions"><Link prefetch={false} className="nv-about-cta nv-primary" href="/">Browse broadcasts <FaArrowRight aria-hidden="true"/></Link><a className="nv-about-secondary" href="#keyboard-shortcuts"><FaKeyboard aria-hidden="true"/> How to navigate</a></div>
    <p className="nv-about-note">Free and open source. No in-app account needed. This protected beta is still being tested.</p>
   </div>
   <figure className="nv-about-preview">
    <div className="nv-about-preview-top"><span>Game view</span><span className="nv-about-sample">Illustration</span></div>
    <div aria-hidden="true" className="nv-about-preview-content">
     <StaticChessboard fen="r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3" theme={brown} showCoordinates={true}/>
     <div className="nv-about-preview-moves"><strong>Moves</strong><div><span>1.</span><span>e4</span><span>e5</span></div><div><span>2.</span><span>Nf3</span><span>Nc6</span></div><div><span>3.</span><span className="nv-about-preview-selected">Bb5</span><span> </span></div><span className="nv-about-preview-speech"><FaHeadphones aria-hidden="true"/> B5 white bishop</span></div>
    </div>
    <figcaption>One board. Clear notation. Your way of reading the game.</figcaption>
   </figure>
  </header>
  <section aria-labelledby="nv-about-features" className="nv-about-feature-section">
   <h2 id="nv-about-features">Built around the way you follow chess.</h2>
   <div className="nv-about-feature-grid">{features.map(({title,icon:Icon,text})=><article key={title} className="nv-about-feature"><div className="nv-about-feature-icon"><Icon aria-hidden="true"/></div><h3>{title}</h3><p>{text}</p></article>)}</div>
  </section>
  <section className="nv-about-mission" aria-labelledby="nv-about-mission">
   <div><p className="nv-about-kicker">The reason we're here</p><h2 id="nv-about-mission">Chess should be accessible to everyone.</h2></div>
   <div><p>NVChess was created by FM Alexey Streltsov, a visually impaired chess player, to make live tournament broadcasts easier to follow independently.</p><p>It is part of <a href="https://forceply.com">ForcePly</a>, an open-source chess software ecosystem. We build with accessibility in mind from the start, and continue real-device assistive technology qualification before declaring the beta ready for general release.</p></div>
  </section>
  <section id="keyboard-shortcuts" className="nv-about-keyboard" aria-label="How to navigate">
   <div><p className="nv-about-kicker">Keyboard first</p><h2>Never lose your place.</h2><p>Open a game and use the arrow keys immediately. The information button in the navigation bar opens the same keyboard guide whenever you need it.</p><Link prefetch={false} className="nv-about-secondary" href="/settings">Personalize your game settings <FaArrowRight aria-hidden="true"/></Link></div>
   <KeyboardHelp/>
  </section>
  <section className="nv-about-sources" aria-labelledby="nv-about-sources">
   <div><p className="nv-about-kicker">Open and transparent</p><h2 id="nv-about-sources">Built with the chess community.</h2><p>Public broadcasts come from <a href="https://lichess.org/broadcast">Lichess</a> and <a href="https://www.chess.com/events">Chess.com</a>. Results retain source attribution; provisional standings and unofficial integrations are identified separately.</p><p>Thanks to the <a href="https://chessever.com/about">ChessEver</a> open-source contributors for broadcast navigation and live-update design ideas.</p></div>
   <div className="nv-about-source-links"><strong><a href="https://github.com/forceply/nvchess/blob/beta/LICENSE">GPL-3.0-or-later</a></strong><a href="https://github.com/forceply/nvchess">Application source and license <FaArrowRight aria-hidden="true"/></a><a href="/stockfish/SOURCE.md">Stockfish corresponding source and build instructions <FaArrowRight aria-hidden="true"/></a><a href="https://github.com/forceply/nvchess/blob/beta/THIRD_PARTY_NOTICES.md">Third-party notices <FaArrowRight aria-hidden="true"/></a></div>
  </section>
  <section className="nv-about-final" aria-label="Explore NVChess"><h2>Ready to follow a game?</h2><Link prefetch={false} className="nv-about-cta nv-primary" href="/">Browse live broadcasts <FaArrowRight aria-hidden="true"/></Link></section>
 </article>;
}
