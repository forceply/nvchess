import { useEffect, useRef, useState, useCallback } from 'react';
import { Chess } from 'gigachess/chessjs';

export interface EngineLine {
    id: number; // multipv index
    cp?: number;
    mate?: number;
    depth: number;
    pv: string;
    pvSan: string; // SAN notation with move numbers
}

export interface EngineEvaluation {
    lines: EngineLine[];
}

export interface StockfishHook {
    evaluation: EngineEvaluation;
    isReady: boolean;
    engineName: string;
    startAnalysis: (fen: string) => void;
    stopAnalysis: () => void;
    setDepth: (depth: number) => void;
}

const useStockfish = (enabled = true): StockfishHook => {
    const worker = useRef<Worker | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [engineName, setEngineName] = useState<string>("");
    const [evaluation, setEvaluation] = useState<EngineEvaluation>({ lines: [] });
    const [targetDepth, setTargetDepth] = useState(99); // Unlimited depth (effectively)
    const currentFen = useRef<string>("startpos");
    const engineState = useRef<'IDLE' | 'SEARCHING' | 'STOPPING'>('IDLE');
    const pendingFen = useRef<string | null>(null);

    // Ref for targetDepth to avoid stale closures in the worker's onmessage handler
    const targetDepthRef = useRef(targetDepth);
    useEffect(() => { targetDepthRef.current = targetDepth; }, [targetDepth]);

    const parseInfo = useCallback((msg: string) => {
        const parts = msg.split(' ');
        let depth = 0;
        let multipv = 1;
        let cp: number | undefined;
        let mate: number | undefined;
        let pv = '';

        for (let i = 0; i < parts.length; i++) {
            if (parts[i] === 'depth') {
                depth = parseInt(parts[i + 1], 10);
            } else if (parts[i] === 'multipv') {
                multipv = parseInt(parts[i + 1], 10);
            } else if (parts[i] === 'score') {
                if (parts[i + 1] === 'cp') {
                    cp = parseInt(parts[i + 2], 10);
                } else if (parts[i + 1] === 'mate') {
                    mate = parseInt(parts[i + 2], 10);
                }
            } else if (parts[i] === 'pv') {
                pv = parts.slice(i + 1).join(' ');
                break;
            }
        }

        if (depth > 0 && (cp !== undefined || mate !== undefined)) {
            // Calculate White's perspective score
            let turn = 'w';
            try {
                const chess = new Chess(currentFen.current === "startpos" ? undefined : currentFen.current);
                turn = chess.turn(); // 'w' or 'b'
            } catch (e) {
                console.error('Error creating Chess instance for FEN:', currentFen.current, e);
            }

            let whiteCp = cp;
            let whiteMate = mate;

            if (turn === 'b') {
                if (whiteCp !== undefined) whiteCp = -whiteCp;
                if (whiteMate !== undefined) whiteMate = -whiteMate;
            }

            // Convert PV to SAN
            let pvSan = '';
            try {
                const moves = pv.split(' ');
                const tempChess = new Chess(currentFen.current === "startpos" ? undefined : currentFen.current);
                const sanParts: string[] = [];

                for (const move of moves) {
                    const from = move.substring(0, 2);
                    const to = move.substring(2, 4);
                    const promotion = move.length > 4 ? move.substring(4, 5) : undefined;

                    const turnBefore = tempChess.turn();
                    const moveNumber = tempChess.moveNumber();
                    const moveObj = tempChess.move({ from, to, promotion });

                    if (moveObj) {
                        if (turnBefore === 'w') {
                            sanParts.push(`${moveNumber}. ${moveObj.san}`);
                        } else {
                            if (sanParts.length === 0) {
                                sanParts.push(`${moveNumber}... ${moveObj.san}`);
                            } else {
                                sanParts.push(moveObj.san);
                            }
                        }
                    }
                }
                pvSan = sanParts.join(' ');

            } catch (e) {
                console.error('Error generating SAN:', e);
                pvSan = pv; // Fallback
            }

            setEvaluation(prev => {
                const newLines = [...prev.lines];
                const index = newLines.findIndex(l => l.id === multipv);
                const newLine = { id: multipv, depth, cp: whiteCp, mate: whiteMate, pv, pvSan };
                if (index >= 0) {
                    newLines[index] = newLine;
                } else {
                    newLines.push(newLine);
                }
                newLines.sort((a, b) => a.id - b.id);
                return { lines: newLines };
            });
        }
    }, []);

    const runPending = useCallback(() => {
        if (pendingFen.current && worker.current) {
            const fen = pendingFen.current;
            pendingFen.current = null;


            currentFen.current = fen;
            setEvaluation({ lines: [] });

            engineState.current = 'SEARCHING';
            worker.current.postMessage(`position fen ${fen}`);
            worker.current.postMessage(`go depth ${targetDepthRef.current}`);
        }
    }, []);

    // Stable reference for runPending to be used in onmessage
    const runPendingRef = useRef(runPending);
    useEffect(() => { runPendingRef.current = runPending; }, [runPending]);

    useEffect(() => {
        let initTimer:ReturnType<typeof setTimeout>|undefined;
        let ready=false;
        // Initialize worker
        if (!enabled) { setIsReady(false); setEvaluation({lines:[]}); engineState.current='IDLE'; pendingFen.current=null; return; }
        if (typeof window !== 'undefined' && !worker.current) {
            try {


                worker.current = new Worker('/stockfish/stockfish.js');

                worker.current.onerror = (err) => {
                    console.error('Stockfish Worker Error:', err);
                };

                worker.current.onmessage = (e) => {
                    const msg = e.data;


                    const trimmedMsg = msg.trim();

                    if (trimmedMsg === 'uciok') {

                        // Configure engine
                        worker.current?.postMessage('setoption name MultiPV value 3');
                        worker.current?.postMessage('setoption name Threads value 1'); // Use 1 thread for stability in WASM
                        worker.current?.postMessage('setoption name Hash value 32');
                        worker.current?.postMessage('isready');
                    }

                    if (msg.startsWith('id name ')) {
                        const name = msg.replace('id name ', '').trim();
                        setEngineName(name);
                    }

                    if (trimmedMsg === 'readyok') {

                        ready=true;if(initTimer)clearTimeout(initTimer);setIsReady(true);
                    }

                    if (msg.startsWith('info depth') && engineState.current === 'SEARCHING') {
                        parseInfo(msg);
                    }

                    if (msg.startsWith('bestmove')) {
                        // console.log('Stockfish bestmove received');
                        engineState.current = 'IDLE';
                        runPendingRef.current(); // Check if there's a pending analysis request
                    }
                };

                worker.current.postMessage('uci');

                // Timeout check
                initTimer=setTimeout(() => {
                    if (!ready) {
                        console.warn('Stockfish initialization timed out (5s). Sending uci again...');
                        worker.current?.postMessage('uci');
                    }
                }, 5000);

            } catch (error) {
                console.error('Failed to create Stockfish worker:', error);
            }
        }

        return () => {
            if(initTimer)clearTimeout(initTimer);
            if (worker.current) {
                worker.current.terminate();
                worker.current = null;
            }
        };
    }, [parseInfo, enabled]);

    // Trigger analysis when engine becomes ready if there's a pending FEN
    useEffect(() => {
        if (isReady && pendingFen.current && engineState.current === 'IDLE') {
            runPending();
        }
    }, [isReady, runPending]);

    const startAnalysis = useCallback((fen: string) => {
        pendingFen.current = fen; // Always queue the latest request

        if (!worker.current || !isReady) {

            return;
        }

        if (engineState.current === 'SEARCHING') {

            engineState.current = 'STOPPING';
            worker.current.postMessage('stop');
        } else if (engineState.current === 'IDLE') {
            runPending();
        }
        // If STOPPING, we just wait for bestmove, which will trigger runPending
    }, [isReady, runPending]);

    const stopAnalysis = useCallback(() => {
        if (worker.current) {
            worker.current.postMessage('stop');
        }
        engineState.current = 'STOPPING';
        pendingFen.current = null;
        setEvaluation({ lines: [] });
    }, []);

    const setDepth = useCallback((depth: number) => {
        setTargetDepth(depth);
    }, []);

    return {
        evaluation,
        isReady,
        engineName,
        startAnalysis,
        stopAnalysis,
        setDepth
    };
};

export default useStockfish;
