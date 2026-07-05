
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  doc,
  updateDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Message, UserProfile } from '../types';
import { useAuth } from '../hooks/useAuth';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { ScrollArea } from './ui/scroll-area';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Send, ChevronLeft, Ban, Sparkles, BadgeCheck } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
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

interface ChatProps {
  matchId: string;
  partner: UserProfile;
  onBack: () => void;
  onBlock?: () => void;
  onViewProfile?: () => void;
  synergy?: { score: number, insight: string } | 'loading' | 'error';
}

export function Chat({ matchId, partner, onBack, onBlock, onViewProfile, synergy }: ChatProps) {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isGeneratingIcebreakers, setIsGeneratingIcebreakers] = useState(false);
  const [icebreakers, setIcebreakers] = useState<string[]>([]);
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!matchId) return;

    const q = query(
      collection(db, 'matches', matchId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];
      setMessages(msgs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `matches/${matchId}/messages`);
    });

    return () => unsubscribe();
  }, [matchId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user) return;

    const messageText = newMessage;
    setNewMessage('');
    setIcebreakers([]); // Clear any generated icebreakers once a message is sent

    try {
      await addDoc(collection(db, 'matches', matchId, 'messages'), {
        senderId: user.uid,
        text: messageText,
        createdAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'matches', matchId), {
        lastMessage: messageText,
        lastMessageAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `matches/${matchId}/messages`);
    }
  };

  const handleGenerateIcebreakers = async () => {
    if (!profile) return;
    setIsGeneratingIcebreakers(true);
    setIcebreakers([]);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `You are a professional networking assistant. 
User 1 (The sender): ${profile.headline}, Industry: ${profile.industry}, Bio: ${profile.bio}
User 2 (The receiver): ${partner.headline}, Industry: ${partner.industry}, Bio: ${partner.bio}

Generate 3 personalized, professional, and friendly opening messages (icebreakers) that User 1 can send to User 2. They should reference their shared or complementary backgrounds.`;

      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: prompt,
        config: { 
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING
            },
            description: "An array of 3 string opening lines"
          }
        }
      });
      const data = JSON.parse(response.text || '[]');
      if (Array.isArray(data) && data.length > 0) {
        setIcebreakers(data.slice(0, 3));
      }
    } catch (err) {
      console.error("Icebreaker generation failed", err);
    } finally {
      setIsGeneratingIcebreakers(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-zinc-950 relative">
      <AlertDialog open={showBlockDialog} onOpenChange={setShowBlockDialog}>
        <AlertDialogContent className="z-[100]">
          <AlertDialogHeader>
            <AlertDialogTitle>Block User?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to block {partner.name}? You won't see them again and they won't be able to match or message you.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!onBlock}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (onBlock) onBlock();
                setShowBlockDialog(false);
              }}
            >
              Block
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div className="flex items-center gap-4 border-b dark:border-zinc-800 p-4">
        <Button variant="ghost" size="icon" className="dark:text-gray-300" onClick={onBack}>
          <ChevronLeft className="h-6 w-6" />
        </Button>
        <button 
          className="flex items-center gap-4 flex-1 text-left hover:bg-gray-50 dark:hover:bg-zinc-900/50 p-1.5 -ml-1.5 rounded-lg transition-colors cursor-pointer"
          onClick={onViewProfile}
        >
          <Avatar>
            <AvatarImage src={partner.picture} />
            <AvatarFallback className="dark:bg-zinc-800 dark:text-zinc-300">{partner.name.substring(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-semibold dark:text-gray-100 hover:underline">{partner.name}</h3>
              {partner.isVerified && <BadgeCheck className="h-4 w-4 text-blue-400" />}
            </div>
            <p className="text-xs text-muted-foreground line-clamp-1">{partner.headline}</p>
          </div>
        </button>
        {typeof synergy === 'object' && (
          <TooltipProvider>
            <Tooltip delayDuration={300}>
              <TooltipTrigger asChild>
                <div className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-transparent cursor-help",
                  synergy.score >= 80 ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/50" :
                  synergy.score >= 60 ? "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/50" :
                  "bg-yellow-50 dark:bg-yellow-950/30 text-yellow-600 dark:text-yellow-400 border-yellow-100 dark:border-yellow-900/50"
                )}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span className="text-sm font-bold">{synergy.score}%</span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-[250px] p-3 leading-relaxed text-sm shadow-xl z-[100]" sideOffset={10}>
                <p className="font-semibold mb-1">Synergy Match</p>
                <p>{synergy.insight}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        {onBlock && (
          <Button variant="ghost" size="icon" className="ml-auto text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30" onClick={() => setShowBlockDialog(true)} title="Block User">
            <Ban className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center pt-10 text-center space-y-4">
              <div className="h-16 w-16 bg-blue-50 dark:bg-zinc-900 rounded-full flex items-center justify-center flex-shrink-0">
                <Sparkles className="h-8 w-8 text-blue-500 dark:text-blue-400" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100">Start the conversation</h4>
                <p className="text-gray-500 dark:text-gray-400 text-sm max-w-xs mx-auto">Not sure what to say? Tap the Sparkles icon below to let AI analyze both profiles and suggest a personalized opening line.</p>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col max-w-[80%]",
                msg.senderId === user?.uid ? "ml-auto items-end" : "items-start"
              )}
            >
              <div
                className={cn(
                  "rounded-2xl px-4 py-2 text-sm shadow-sm",
                  msg.senderId === user?.uid
                    ? "bg-blue-600 text-white rounded-tr-none"
                    : "bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-gray-100 rounded-tl-none"
                )}
              >
                {msg.text}
              </div>
              <span className="mt-1 text-[10px] text-muted-foreground">
                {msg.createdAt && format(msg.createdAt.toDate(), 'HH:mm')}
              </span>
            </div>
          ))}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* Footer Area with Icebreakers and Input */}
      <div className="flex flex-col border-t dark:border-zinc-800 bg-white dark:bg-zinc-950 relative">
        {icebreakers.length > 0 && (
          <div className="absolute bottom-full left-0 right-0 bg-white dark:bg-zinc-950 border-t dark:border-zinc-800 p-4 shadow-[0_-10px_15px_-3px_rgba(0,0,0,0.05)] rounded-t-2xl z-10 flex flex-col gap-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> AI Suggestions
              </span>
              <button 
                onClick={() => setIcebreakers([])}
                className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-1"
              >
                <Ban className="h-4 w-4" />
              </button>
            </div>
            {icebreakers.map((line, i) => (
              <button
                key={i}
                onClick={() => { setNewMessage(line); setIcebreakers([]); }}
                className="text-left text-sm p-3 rounded-xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50 dark:bg-indigo-950/50 text-gray-800 dark:text-gray-200 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition-colors shadow-sm"
              >
                {line}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSendMessage} className="flex items-center gap-2 p-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full text-indigo-500 dark:text-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950 shrink-0"
            onClick={handleGenerateIcebreakers}
            disabled={isGeneratingIcebreakers}
            title="Generate AI Icebreakers"
          >
            <Sparkles className={cn("h-5 w-5", isGeneratingIcebreakers && "animate-pulse")} />
          </Button>

          <Input
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="flex-1 rounded-full bg-gray-50 dark:bg-zinc-900 border-none px-6 focus-visible:ring-1 text-gray-900 dark:text-gray-100"
          />
          <Button 
            type="submit" 
            size="icon" 
            disabled={!newMessage.trim()}
            className="rounded-full bg-blue-600 hover:bg-blue-700 shrink-0 text-white"
          >
            <Send className="h-5 w-5" />
          </Button>
        </form>
      </div>
    </div>
  );
}
