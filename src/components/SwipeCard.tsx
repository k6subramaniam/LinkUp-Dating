
import React, { useState } from 'react';
import { motion, useMotionValue, useTransform, PanInfo } from 'framer-motion';
import { Heart, X, Info, Briefcase, MapPin, Ban, Sparkles, HelpCircle, Loader2, BadgeCheck } from 'lucide-react';
import { UserProfile } from '../types';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from './ui/tooltip';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

interface SwipeCardProps {
  profile: UserProfile;
  onSwipe: (direction: 'left' | 'right') => void | Promise<void>;
  onInfoClick?: () => void;
  onBlock?: () => void;
  synergy?: { score: number, insight: string } | 'loading' | 'error';
}

export const SwipeCard: React.FC<SwipeCardProps> = ({ profile, onSwipe, onInfoClick, onBlock, synergy }) => {
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-25, 25]);
  const opacity = useTransform(x, [-200, -150, 0, 150, 200], [0, 1, 1, 1, 0]);
  const likeOpacity = useTransform(x, [50, 150], [0, 1]);
  const nopeOpacity = useTransform(x, [-150, -50], [1, 0]);

  const handleDragEnd = (event: any, info: PanInfo) => {
    if (info.offset.x > 100) {
      onSwipe('right');
    } else if (info.offset.x < -100) {
      onSwipe('left');
    }
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center p-4">
      <AlertDialog open={showBlockDialog} onOpenChange={setShowBlockDialog}>
        <AlertDialogContent className="z-[100]">
          <AlertDialogHeader>
            <AlertDialogTitle>Block User?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to block {profile.name}? You won't see them again and they won't be able to match or message you.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!onBlock}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={(e) => {
                e.stopPropagation();
                if (onBlock) onBlock();
                setShowBlockDialog(false);
              }}
            >
              Block
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <motion.div
        style={{ x, rotate, opacity }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        onDragEnd={handleDragEnd}
        animate={{ x: 0, transition: { type: 'spring', stiffness: 300, damping: 20 } }}
        whileTap={{ scale: 1.05 }}
        className="relative h-[600px] w-full max-w-[400px] cursor-grab active:cursor-grabbing overflow-hidden rounded-3xl bg-white shadow-2xl border border-gray-100 dark:bg-zinc-900 dark:border-zinc-800"
      >
        <div className="absolute right-4 top-4 z-10 flex flex-col gap-2">
          {onBlock && (
            <Button
              size="icon"
              variant="secondary"
              className="h-10 w-10 rounded-full bg-white/90 text-red-500 shadow-xl backdrop-blur-md hover:bg-red-50 dark:bg-zinc-900/90 dark:hover:bg-zinc-800"
              onClick={(e) => {
                e.stopPropagation();
                setShowBlockDialog(true);
              }}
              title="Block User"
            >
              <Ban className="h-5 w-5" />
            </Button>
          )}
        </div>
        {/* Profile Image */}
        <div className="h-[75%] w-full bg-gray-100 dark:bg-zinc-800">
          <img
            src={profile.picture || `https://picsum.photos/seed/${profile.name}/400/600`}
            alt={profile.name}
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
          
          {/* Overlay Gradients */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          
          {/* Swipe Indicators */}
          <motion.div
            style={{ opacity: likeOpacity }}
            className="absolute top-10 left-10 rounded-lg border-4 border-green-500 px-4 py-2 text-3xl font-bold uppercase text-green-500 -rotate-12"
          >
            LIKE
          </motion.div>
          <motion.div
            style={{ opacity: nopeOpacity }}
            className="absolute top-10 right-10 rounded-lg border-4 border-red-500 px-4 py-2 text-3xl font-bold uppercase text-red-500 rotate-12"
          >
            PASS
          </motion.div>
        </div>

        {/* Profile Info */}
        <div className="absolute bottom-0 w-full p-6 text-white bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-20">
          <div className="flex items-end justify-between">
            <div className="space-y-3 flex-1 pr-4">
              {synergy === 'loading' && (
                <div className="flex items-center gap-2 rounded-xl bg-black/40 p-2 backdrop-blur-md w-max border border-white/10 dark:bg-black/60 shadow-lg">
                  <Loader2 className="h-4 w-4 text-indigo-300 animate-spin" />
                  <span className="text-sm font-medium text-indigo-200">Analyzing Synergy...</span>
                </div>
              )}
              {synergy === 'error' && (
                <div className="flex items-center gap-2 rounded-xl bg-black/40 p-2 backdrop-blur-md w-max border border-white/10 dark:bg-black/60">
                  <Sparkles className="h-4 w-4 text-gray-400" />
                  <span className="text-xs text-gray-300">Synergy score unavailable</span>
                </div>
              )}
              {typeof synergy === 'object' && (
                <div className={cn(
                  "rounded-2xl p-3 backdrop-blur-md border shadow-xl flex flex-col gap-2 pointer-events-auto min-w-[200px]",
                  synergy.score >= 80 ? "bg-emerald-950/80 border-emerald-500/30" :
                  synergy.score >= 60 ? "bg-blue-950/80 border-blue-500/30" :
                  "bg-yellow-950/80 border-yellow-500/30"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className={cn(
                        "h-4 w-4",
                        synergy.score >= 80 ? "text-emerald-400" :
                        synergy.score >= 60 ? "text-blue-400" :
                        "text-yellow-400"
                      )} />
                      <span className="text-sm font-bold text-white">Synergy Match</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs">
                      <span className={cn(
                        "font-bold text-lg",
                        synergy.score >= 80 ? "text-emerald-400" :
                        synergy.score >= 60 ? "text-blue-400" :
                        "text-yellow-400"
                      )}>{synergy.score}%</span>
                      <TooltipProvider>
                        <Tooltip delayDuration={300}>
                          <TooltipTrigger
                            className="flex items-center justify-center p-1 rounded-full hover:bg-white/10 text-gray-300"
                            onPointerDown={(e: any) => e.stopPropagation()}
                            onClick={(e: any) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            <HelpCircle className="h-4 w-4" />
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-[250px] bg-zinc-900 border-zinc-700 text-zinc-50 shadow-xl z-[100] relative" sideOffset={10}>
                            <p className="text-xs leading-relaxed">{synergy.insight}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>
                  <div className="w-full bg-black/40 rounded-full h-1.5 overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded-full transition-all duration-1000 ease-out",
                        synergy.score >= 80 ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" :
                        synergy.score >= 60 ? "bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]" :
                        "bg-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.5)]"
                      )}
                      style={{ width: `${synergy.score}%` }}
                    />
                  </div>
                </div>
              )}
              
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-3xl font-bold">{profile.name}</h2>
                  {profile.isVerified && (
                    <BadgeCheck className="h-6 w-6 text-blue-400" />
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-200">
                  <Briefcase className="h-4 w-4" />
                  <span className="line-clamp-1">{profile.headline || 'Professional'}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <MapPin className="h-4 w-4" />
                  <span>{profile.location || 'Remote / Worldwide'}</span>
                </div>
              </div>
            </div>
          </div>
          
          <Button
            variant="secondary"
            className="w-full mt-5 bg-white/20 backdrop-blur-md text-white hover:bg-white/30 dark:bg-black/40 dark:hover:bg-black/60 pointer-events-auto border border-white/10"
            onClick={(e) => {
              e.stopPropagation();
              onInfoClick?.();
            }}
          >
            <Info className="mr-2 h-4 w-4" />
            View Full Profile
          </Button>
        </div>
      </motion.div>

      {/* Manual buttons for easier usage */}
      <div className="absolute bottom-8 flex gap-6 z-10 pointer-events-none">
        <Button
          variant="outline"
          size="icon"
          className="h-16 w-16 pointer-events-auto rounded-full border-2 border-red-200 text-red-500 bg-white hover:bg-red-50 hover:text-red-700 shadow-lg dark:bg-zinc-900 dark:border-red-900/50"
          onClick={() => onSwipe('left')}
        >
          <X className="h-8 w-8" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-16 w-16 pointer-events-auto rounded-full border-2 border-green-200 text-green-500 bg-white hover:bg-green-50 hover:text-green-700 shadow-lg dark:bg-zinc-900 dark:border-green-900/50"
          onClick={() => onSwipe('right')}
        >
          <Heart className="h-8 w-8" />
        </Button>
      </div>
    </div>
  );
}
