import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Trophy, Users } from 'lucide-react';
import { Button } from './ui/button';

export function MiniGame() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [targets, setTargets] = useState<{ id: number; x: number; y: number }[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout>();

  const startGame = () => {
    setIsPlaying(true);
    setScore(0);
    setTimeLeft(30);
    setTargets([]);
    spawnTarget();
  };

  const spawnTarget = () => {
    if (!containerRef.current) return;
    const { width, height } = containerRef.current.getBoundingClientRect();
    const size = 48; // Target size
    const x = Math.random() * (width - size);
    const y = Math.random() * (height - size);
    
    setTargets([{ id: Date.now(), x, y }]);
  };

  const handleCatch = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setScore(s => s + 10);
    spawnTarget();
  };

  useEffect(() => {
    if (isPlaying && timeLeft > 0) {
      timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    } else if (timeLeft === 0) {
      setIsPlaying(false);
      setTargets([]);
    }
    return () => clearTimeout(timerRef.current);
  }, [isPlaying, timeLeft]);

  return (
    <div className="w-full max-w-sm rounded-3xl border dark:border-zinc-800 bg-slate-100 dark:bg-zinc-900 overflow-hidden shadow-lg mx-auto">
      <div className="p-4 bg-white dark:bg-zinc-950 border-b dark:border-zinc-800 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-yellow-500" />
          <span className="font-bold">{score}</span>
        </div>
        <div className="text-sm font-medium text-gray-500">
          {timeLeft > 0 ? `${timeLeft}s` : 'Time Over'}
        </div>
      </div>
      
      <div 
        ref={containerRef} 
        className="relative h-[250px] w-full bg-slate-50 dark:bg-zinc-900 cursor-crosshair overflow-hidden flex items-center justify-center p-4"
      >
        {!isPlaying ? (
          <div className="text-center space-y-4 relative z-10 w-full flex flex-col items-center">
            <Users className="h-10 w-10 text-blue-500 opacity-80" />
            <div>
              <h4 className="font-bold text-gray-800 dark:text-gray-200">Catch the Connection!</h4>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-[200px]">Catch as many new connections as possible before time runs out.</p>
            </div>
            <Button onClick={startGame} className="bg-blue-600 hover:bg-blue-700 text-white rounded-full font-bold px-8 shadow-md hover:shadow-lg transition-all active:scale-95">
              {timeLeft === 0 ? 'Play Again' : 'Start Networking'}
            </Button>
          </div>
        ) : (
          targets.map(target => (
            <motion.button
              key={target.id}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", bounce: 0.5 }}
              className="absolute flex items-center justify-center h-12 w-12 rounded-full bg-blue-500 text-white shadow-lg hover:bg-blue-400"
              style={{ left: target.x, top: target.y }}
              onMouseDown={(e) => handleCatch(target.id, e)}
            >
              <Users className="h-6 w-6" />
            </motion.button>
          ))
        )}
      </div>
    </div>
  );
}
