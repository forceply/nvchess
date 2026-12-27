import { ms, sq } from "date-fns/locale";
import { NVBOpts } from "./nvbinterfaces";

const SYMBOLS = "pnbrqkPNBRQK";
const SAM_SYMBOLS = "NBRQK";

const FILES = "abcdefgh";

const BLACK = "b";
const WHITE = "w";

// const DEFAULT_STATUS = "Accessible board menu.";
const DEFAULT_STATUS = "";

const SQUARE_MAP = {
  a8: 0,
  b8: 1,
  c8: 2,
  d8: 3,
  e8: 4,
  f8: 5,
  g8: 6,
  h8: 7,
  a7: 16,
  b7: 17,
  c7: 18,
  d7: 19,
  e7: 20,
  f7: 21,
  g7: 22,
  h7: 23,
  a6: 32,
  b6: 33,
  c6: 34,
  d6: 35,
  e6: 36,
  f6: 37,
  g6: 38,
  h6: 39,
  a5: 48,
  b5: 49,
  c5: 50,
  d5: 51,
  e5: 52,
  f5: 53,
  g5: 54,
  h5: 55,
  a4: 64,
  b4: 65,
  c4: 66,
  d4: 67,
  e4: 68,
  f4: 69,
  g4: 70,
  h4: 71,
  a3: 80,
  b3: 81,
  c3: 82,
  d3: 83,
  e3: 84,
  f3: 85,
  g3: 86,
  h3: 87,
  a2: 96,
  b2: 97,
  c2: 98,
  d2: 99,
  e2: 100,
  f2: 101,
  g2: 102,
  h2: 103,
  a1: 112,
  b1: 113,
  c1: 114,
  d1: 115,
  e1: 116,
  f1: 117,
  g1: 118,
  h1: 119,
};

const FILE_MAP_EXPLICIT = {
  a: "Anna",
  b: "Bella",
  c: "Cesar",
  d: "David",
  e: "Eva",
  f: "Felix",
  g: "Gustav",
  h: "Hektor",
};
const PIECE_MAP_EXPLICIT_ENG = {
  p: "Pawn",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
  k: "King",
};

const COLOR_MAP_EXPLICIT_ENG = {
  b: "Black",
  w: "White",
};

/* Translation settings */
const FILE_MAP = FILE_MAP_EXPLICIT;
const PIECE_MAP = PIECE_MAP_EXPLICIT_ENG;
const COLOR_MAP = COLOR_MAP_EXPLICIT_ENG;

class nvBoard {
  fen: string;
  gameResult: string;
  orientation: string;
  description: string[][][] = [];
  online: boolean;
  use_desc: boolean;
  use_nav: boolean;
  config: NVBOpts;

  constructor(
    gameResult: string,
    config: NVBOpts,
    orientation: string = "white",
    online = true,
    navigation = false,
    description = true
  ) {
    this.gameResult = gameResult;
    this.orientation = orientation.charAt(0);
    this.online = online;
    this.use_nav = navigation;
    this.use_desc = description;
    this.config = config;
  }

  generate() {
    function generateDesc() {
      let desc = document.createElement("div");
      desc.setAttribute("id", "nvboard-desc");

      desc.setAttribute("class", "sr-only");

      return desc;
    }

    function generateNav(orientation: string) {
      // let nav = document.createElement("div");
      // nav.setAttribute("id", "nvboard-nav");

      let nav = document.getElementById("nvboard-nav");

      for (let i = 1; i <= 8; i++) {
        let rank = i;
        if (orientation === WHITE) rank = 9 - i;
        // let rankDiv = document.createElement("div");
        // rankDiv.setAttribute("id", rank.toString());
        // rankDiv.setAttribute("class", "nvboard-rank");

        for (let j = 0; j < 8; j++) {
          let file = j;
          if (orientation === BLACK) file = 7 - j;
          let sqrDiv = document.createElement("div");
          let sqrChar = FILES.charAt(file);
          sqrDiv.setAttribute("id", sqrChar + rank);
          sqrDiv.setAttribute("class", "nvboard-square");
          // should be possible to change between short and full insettings
          // sqrDiv.innerText = FILE_MAP[sqrChar] + " " + rank;
          sqrDiv.innerText = sqrChar + " " + rank;

          nav.appendChild(sqrDiv);
        }
      }

      nav.setAttribute("class", "sr-only");

      return nav;
    }

    // Main div
    let nvboard = document.createElement("div");
    nvboard.setAttribute("id", "nvboard");
    nvboard.setAttribute("class", "sr-only");

    // Status div
    let statusDiv: HTMLElement = document.createElement("div");
    statusDiv.setAttribute("id", "sr-status");
    statusDiv.setAttribute("aria-live", "polite");
    statusDiv.setAttribute("role", "status");
    statusDiv.setAttribute("tabindex", "0");
    statusDiv.innerText = DEFAULT_STATUS;
    statusDiv.setAttribute("class", "sr-only");
    nvboard.appendChild(statusDiv);

    // Description div
    // Description div
    if (this.use_desc) {
      let descHeader: HTMLElement = document.createElement("h2");
      descHeader.innerText = "Board Description";
      descHeader.setAttribute("class", "sr-only");
      nvboard.appendChild(descHeader);
      nvboard.appendChild(generateDesc());
    }
    // Navigation div
    if (this.use_nav) {
      // let navHeader: HTMLElement = document.createElement("h1");
      // navHeader.innerText = "Board Navigation";
      // navHeader.setAttribute("class", "sr-only");
      // nvboard.appendChild(navHeader);
      // nvboard.appendChild(generateNav(this.orientation));
      generateNav(this.orientation);
    }

    return nvboard;
  }

  put(piece: any, square: string) {
    /* check for valid square */
    if (!(square in SQUARE_MAP)) {
      return false;
    }

    //let sq = SQUARE_MAP[square]

    /* populate empty square if no piece send */
    if (piece === null) {
      let sqele = document.getElementById(square);
      if (!sqele) return false;
      // should be option to change between short and full in settings
      //sqele.innerText = FILE_MAP[square.charAt(0)] + " " + square.charAt(1);
      sqele.innerText = square;

      return true;
    }
    /* check for valid piece object */
    if (!("type" in piece && "color" in piece)) {
      return false;
    }

    /* check for piece */
    if (SYMBOLS.indexOf(piece.type.toLowerCase()) === -1) {
      return false;
    }

    // Update description
    if (this.use_desc) {
      // should be possible to change between short and full in settings
      /* full description
      const pieceStr =
        PIECE_MAP[piece.type] +
        " at " +
        FILE_MAP[square.charAt(0)] +
        " " +
        square.charAt(1);
        */
      // short description  
      const pieceStr =   PIECE_MAP[piece.type] +
      " at " + square;

      if (!this.description[piece.color]) this.description[piece.color] = [];
      if (!this.description[piece.color][piece.type])
        this.description[piece.color][piece.type] = [pieceStr];
      else this.description[piece.color][piece.type].push(pieceStr);
    }

    // Update navigation
    if (this.use_nav) {
      let sqele = document.getElementById(square);
      if (!sqele) return false;
      // should be possible to change between short and full in settings
      // sqele.innerText =
      //   FILE_MAP[square.charAt(0)] +
      //   " " +
      //   square.charAt(1) +
      //   ". " +
      //   COLOR_MAP[piece.color] +
      //   " " +
      //   PIECE_MAP[piece.type];
      sqele.innerText =
        COLOR_MAP[piece.color] + " " + PIECE_MAP[piece.type] + " at " + square;
    }
    return true;
  }

  load(fen: string) {
    // Utility functions
    function rank(i: number) {
      return i >> 4;
    }

    function file(i: number) {
      return i & 15;
    }

    function algebraic(i: number) {
      let f = file(i),
        r = rank(i);
      return "abcdefgh".substring(f, f + 1) + "87654321".substring(r, r + 1);
    }

    function is_digit(c: string) {
      return "0123456789".indexOf(c) !== -1;
    }
    function updateDesc(description: string[][][]) {
      let desc = document.getElementById("nvboard-desc");
      if (!desc) return false;

      let newDesc = document.createElement("div");

      let whitePiecesEle = document.createElement("div");
      let whiteHeader = document.createElement("h3");
      whiteHeader.innerText = "White Pieces";
      whitePiecesEle.appendChild(whiteHeader);

      let blackPiecesEle = document.createElement("div");
      let blackHeader = document.createElement("h3");
      blackHeader.innerText = "Black Pieces";
      blackPiecesEle.appendChild(blackHeader);

      // Description order: King, Queens, Rooks, Bishops, Knights, Pawns
      const descOrder = ["k", "q", "r", "b", "n", "p"];

      descOrder.forEach((pt) => {
        if (description[WHITE][pt] && description[WHITE][pt].length > 0) {
          description[WHITE][pt].forEach((piece) => {
            let pieceEle = document.createElement("p");
            pieceEle.innerText = piece;
            whitePiecesEle.appendChild(pieceEle);
          });
        }
      });

      descOrder.forEach((pt) => {
        if (description[BLACK][pt] && description[BLACK][pt].length > 0) {
          description[BLACK][pt].forEach((piece) => {
            let pieceEle = document.createElement("p");
            pieceEle.innerText = piece;
            blackPiecesEle.appendChild(pieceEle);
          });
        }
      });

      newDesc.appendChild(whitePiecesEle);
      newDesc.appendChild(blackPiecesEle);

      desc.innerHTML = newDesc.innerHTML;
    }

    // save latest fen
    this.fen = fen;
    // empty description array
    this.description = [];

    let tokens = fen.split(/\s+/);
    let position = tokens[0];
    let square: number = 0;

    for (let i = 0; i < position.length; i++) {
      let piece = position.charAt(i);

      if (piece === "/") {
        for (let j = square; j < square + 8; j++) {
          this.put(null, algebraic(j));
        }
        square += 8;
      } else if (is_digit(piece)) {
        for (let j = square; j <= square + parseInt(piece, 10); j++) {
          this.put(null, algebraic(j));
        }
        square += parseInt(piece, 10);
      } else {
        let color = piece < "a" ? WHITE : BLACK;
        this.put(
          { type: piece.toLowerCase(), color: color },
          algebraic(square)
        );
        square++;
      }
    }

    updateDesc(this.description);

    return true;

    /*
        turn = tokens[1]

        if (tokens[2].indexOf('K') > -1) {
            castling.w |= BITS.KSIDE_CASTLE
        }
        if (tokens[2].indexOf('Q') > -1) {
            castling.w |= BITS.QSIDE_CASTLE
        }
        if (tokens[2].indexOf('k') > -1) {
            castling.b |= BITS.KSIDE_CASTLE
        }
        if (tokens[2].indexOf('q') > -1) {
            castling.b |= BITS.QSIDE_CASTLE
        }

        ep_square = tokens[3] === '-' ? EMPTY : SQUARE_MAP[tokens[3]]
        half_moves = parseInt(tokens[4], 10)
        move_number = parseInt(tokens[5], 10)
*/
  }

  rotate() {
    // if no navigation - return false
    if (!this.use_nav) return false;

    // Change orientation
    if (this.orientation === WHITE) this.orientation = BLACK;
    else this.orientation = WHITE;

    // re-generate the nvboard
    const nvboardEl = document.getElementById("nvboard");
    if (!nvboardEl) return false;
    nvboardEl.innerHTML = this.generate().innerHTML;

    // re-load the same fen
    this.load(this.fen);

    return true;
  }

  updateStatus(status: string) {
    // The board DOM may be gone (rebuild/unmount, or a stale controller
    // redrawing after navigation) — never crash the announcer.
    const statusEl = document.getElementById("sr-status");
    if (!statusEl) return false;
    statusEl.innerText = status;

    return true;
  }

  focusOnStatus() {
    document.getElementById("sr-status")?.focus();
  }

  announceMove(
    ply: number,
    color: string,
    san: string,
    uci: string,
    promotion: string,
    check: boolean,
    comments: string[],
    lastMove: boolean
  ) {
    if (!ply || !san || !uci) {
      this.updateStatus("Initial position");
      return false;
    }

    const num = Math.round(ply / 2);

    // TODO: implement all configuration options
    if (
      !this.config.pieces &&
      !this.config.files &&
      !this.config.comments &&
      !this.config.colors &&
      !this.config.signs
    ) {
      // replace O-O and O-O-O with 0-0 and 0-0-0
      if (san === "O-O") san = "0-0";
      else if (san === "O-O-O") san = "0-0-0";
      let shortMove = color === "w" ? num + ". " + san : san;
      if (lastMove)
        shortMove += this.gameResult !== "*" ? " " + this.gameResult : "";

      this.updateStatus(shortMove);

      return true;
    }

    let move = "";

    const castles = san === "O-O" || san === "O-O-O";
    const piece =
      SAM_SYMBOLS.indexOf(san.charAt(0)) !== -1
        ? san.charAt(0).toLowerCase()
        : "p";
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const capture = san.indexOf("x") !== -1;
    const promotionPiece = promotion ? san.slice(-1).toLowerCase() : undefined;
    const mate = check && san.indexOf("#") !== -1;

    move += num.toString() + ". " + COLOR_MAP[color];
    if (!castles) {
      move += " " + PIECE_MAP[piece];
      move += " from " + FILE_MAP[from.charAt(0)] + " " + from.charAt(1) + " ";
      move += capture ? "captures " : "to ";
      move += FILE_MAP[to.charAt(0)] + " " + to.charAt(1) + " ";
      move += promotion ? "promotes to " + PIECE_MAP[promotionPiece] + " " : "";
    } else move += san === "O-O" ? "castles short " : "castles long ";
    move += mate ? "mate" : check ? "check" : "";

    if (comments && comments.length > 0)
      comments.forEach((comment) => (move += " " + comment));

    if (lastMove) move += this.gameResult !== "*" ? " " + this.gameResult : "";

    this.updateStatus(move);

    return true;
  }

  update(data: any, online: boolean = this.online, lastMove: boolean = false) {
    //console.log(data)

    const fen = data.fen;

    this.load(fen);

    // if wwe are not at the last move while generating the board, don't read it again
    if (!online) return;

    const ply: number = data.ply;
    const san: string = data.san; //Rb1
    const uci: string = data.uci; //c1b1
    const turn: string = data.turn; //black - after the move
    const color: string = turn === "black" ? WHITE : BLACK;
    const comments: string[] = data.comments;
    const promotion: string = data.move ? data.move.promotion : undefined;
    const check: boolean = data.check;

    this.announceMove(
      ply,
      color,
      san,
      uci,
      promotion,
      check,
      comments,
      lastMove
    );
  }
}

export { nvBoard };
