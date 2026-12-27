import React, { useEffect, useRef, useState } from 'react';
import { EngineEvaluation } from '../hooks/useStockfish';

interface EngineAnalysisProps {
    evaluation: EngineEvaluation;
    isReady: boolean;
    isAnalyzing: boolean;
    toggleAnalysis: () => void;
}

const EngineAnalysis: React.FC<EngineAnalysisProps> = ({
    evaluation,
    isReady,
    isAnalyzing,
    toggleAnalysis,
}) => {
    const evalRef = useRef<HTMLDivElement>(null);
    const linesRef = useRef<HTMLDivElement>(null);
    const lineRefs = useRef<(HTMLDivElement | null)[]>([]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Global shortcuts with Ctrl + Shift to avoid JAWS conflicts
            if (e.ctrlKey && e.shiftKey) {
                if (e.key === 'A' || e.key === 'a') {
                    e.preventDefault();
                    toggleAnalysis();
                    return;
                }

                if (!isAnalyzing) return;

                if (e.key === 'E' || e.key === 'e') {
                    e.preventDefault();
                    evalRef.current?.focus();
                } else if (e.key === 'L' || e.key === 'l') {
                    e.preventDefault();
                    // Focus the first line
                    lineRefs.current[0]?.focus();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isAnalyzing, toggleAnalysis]);

    const [announcement, setAnnouncement] = useState('');
    const prevAnalyzing = useRef(isAnalyzing);

    useEffect(() => {
        if (prevAnalyzing.current !== isAnalyzing) {
            setAnnouncement(isAnalyzing ? 'Engine Analysis Enabled' : 'Engine Analysis Disabled');
            prevAnalyzing.current = isAnalyzing;
        }
    }, [isAnalyzing]);

    const formatScore = (cp?: number, mate?: number) => {
        if (mate !== undefined) {
            return `Mate in ${mate}`;
        }
        if (cp !== undefined) {
            return (cp / 100).toFixed(2);
        }
        return 'calculating...';
    };

    const getLineLabel = (index: number, line: any) => {
        if (!line) return `Line ${index + 1}, calculating...`;
        const score = formatScore(line.cp, line.mate);
        const moves = line.pvSan || line.pv || '';
        return `Line ${index + 1}, Score ${score}, Moves: ${moves}`;
    };

    if (!isAnalyzing && !isReady) {
        return (
            <div className="p-4 bg-gray-900 text-white rounded-lg mt-4">
                <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
                <div className="flex items-center">
                    <label htmlFor="engine-toggle-initial" className="flex items-center cursor-pointer">
                        <div className="relative">
                            <input
                                id="engine-toggle-initial"
                                type="checkbox"
                                className="sr-only"
                                checked={isAnalyzing}
                                onChange={toggleAnalysis}
                                aria-label="Enable Engine Analysis (Ctrl+Shift+A)"
                            />
                            <div className="w-10 h-4 bg-gray-400 rounded-full shadow-inner"></div>
                            <div className="dot absolute w-6 h-6 bg-white rounded-full shadow -left-1 -top-1 transition"></div>
                        </div>
                        <div className="ml-3 text-gray-100 font-bold">
                            Enable Engine (Ctrl+Shift+A)
                        </div>
                    </label>
                </div>
            </div>
        )
    }

    return (
        <div className="p-4 bg-gray-900 text-white rounded-lg mt-4 border border-gray-700">
            <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-100">Engine Analysis</h3>

                <label htmlFor="engine-toggle-main" className="flex items-center cursor-pointer">
                    <div className="mr-3 text-gray-300 text-sm font-bold">
                        {isAnalyzing ? 'Analysis On' : 'Analysis Off'}
                    </div>
                    <div className="relative">
                        <input
                            id="engine-toggle-main"
                            type="checkbox"
                            className="sr-only"
                            checked={isAnalyzing}
                            onChange={toggleAnalysis}
                            aria-label={`Toggle Engine Analysis (Ctrl+Shift+A). Currently ${isAnalyzing ? 'On' : 'Off'}`}
                        />
                        <div className={`block w-14 h-8 rounded-full transition ${isAnalyzing ? 'bg-blue-600' : 'bg-gray-600'}`}></div>
                        <div className={`dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition transform ${isAnalyzing ? 'translate-x-6' : 'translate-x-0'}`}></div>
                    </div>
                </label>
            </div>

            {isAnalyzing && !isReady && (
                <div className="text-yellow-400 font-bold animate-pulse" role="status">Loading Engine...</div>
            )}

            {isAnalyzing && isReady && (
                <div className="space-y-4">
                    {/* Evaluation */}
                    <div
                        ref={evalRef}
                        tabIndex={0}
                        className="p-3 bg-gray-800 rounded border border-gray-600 focus:ring-2 focus:ring-blue-500 outline-none"
                        aria-label={`Evaluation ${evaluation.lines[0] ? formatScore(evaluation.lines[0].cp, evaluation.lines[0].mate) : 'calculating'} Depth ${evaluation.lines[0]?.depth || 0}`}
                        role="region"
                    >
                        <span className="text-gray-400 font-bold mr-2" aria-hidden="true">Eval:</span>
                        <span className="text-2xl font-mono font-bold text-white">
                            {evaluation.lines[0] ? formatScore(evaluation.lines[0].cp, evaluation.lines[0].mate).replace('Mate in ', 'M') : '...'}
                        </span>
                        {evaluation.lines[0] && (
                            <span className="ml-4 text-gray-500 text-sm" aria-hidden="true">(Depth: {evaluation.lines[0].depth})</span>
                        )}
                        {isReady && (
                            <div className="ml-auto text-xs text-gray-600 font-mono" aria-hidden="true">
                                {evaluation.lines.length > 0 ? 'Stockfish 17.1' : ''}
                            </div>
                        )}
                    </div>

                    {/* Lines */}
                    <div
                        className="space-y-2 outline-none"
                        role="list"
                        aria-label="Engine analysis lines"
                    >
                        <div className="text-gray-400 font-bold mb-1" aria-hidden="true">Lines:</div>
                        {evaluation.lines.map((line, index) => (
                            <div
                                key={line.id}
                                ref={el => lineRefs.current[index] = el}
                                tabIndex={0}
                                role="listitem"
                                aria-label={getLineLabel(index, line)}
                                className="p-3 rounded border bg-gray-800 border-gray-700 focus:bg-blue-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-400 outline-none"
                            >
                                <div className="flex items-baseline flex-wrap" aria-hidden="true">
                                    <span className="font-bold text-gray-500 mr-2">
                                        {index + 1}.
                                    </span>
                                    <span className={`font-mono font-bold mr-3 text-lg ${(line.cp || 0) > 0 ? 'text-green-400' : (line.cp || 0) < 0 ? 'text-red-400' : 'text-gray-300'
                                        }`}>
                                        {formatScore(line.cp, line.mate).replace('Mate in ', 'M')}
                                    </span>
                                    <span className="font-mono text-gray-300 leading-relaxed">
                                        {line.pvSan || line.pv}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default EngineAnalysis;
