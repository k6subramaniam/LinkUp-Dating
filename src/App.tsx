
import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  serverTimestamp, 
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  limit,
  updateDoc,
  deleteDoc
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from './firebase';
import { useAuth, AuthProvider } from './hooks/useAuth';
import { UserProfile, Match, Swipe } from './types';
import { SwipeCard } from './components/SwipeCard';
import { Chat } from './components/Chat';
import { MiniGame } from './components/MiniGame';
import { Button } from './components/ui/button';
import { Card, CardContent } from './components/ui/card';
import { Tabs, TabsList, TabsTrigger } from './components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from './components/ui/avatar';
import { Badge } from './components/ui/badge';
import { Input } from './components/ui/input';
import { Textarea } from './components/ui/textarea';
import { Label } from './components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./components/ui/alert-dialog";
import { GoogleGenAI } from '@google/genai';
import { 
  Users, 
  MessageSquare, 
  User as UserIcon, 
  Linkedin, 
  LogOut, 
  RefreshCcw,
  Ghost,
  Edit3,
  Check,
  X,
  MapPin,
  Briefcase,
  Sparkles,
  Search,
  Camera,
  BadgeCheck,
  GraduationCap,
  Building2,
  Filter
} from 'lucide-react';
import { cn } from './lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { calculateAdvancedMatchScore } from './lib/matchingAlgorithm';
import { ThemeToggle } from './components/ThemeToggle';
import { Type } from '@google/genai';

import { Logo } from './components/Logo';

import { Onboarding } from './components/Onboarding';
import { LoginScreen } from './components/LoginScreen';

function AppContent() {
  const { user, profile, loading, signIn, logout, linkLinkedIn } = useAuth();
  const [activeTab, setActiveTab] = useState<'discover' | 'matches' | 'profile'>('discover');
  const [discoverProfiles, setDiscoverProfiles] = useState<UserProfile[]>([]);
  const [matches, setMatches] = useState<(Match & { partner: UserProfile })[]>([]);
  const [activeChat, setActiveChat] = useState<{ matchId: string; partner: UserProfile } | null>(null);
  const [matchNotification, setMatchNotification] = useState<UserProfile | null>(null);
  const [infoModalProfile, setInfoModalProfile] = useState<UserProfile | null>(null);
  const [synergies, setSynergies] = useState<Record<string, { score: number, insight: string } | 'loading' | 'error'>>({});

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [isPolishingBio, setIsPolishingBio] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    headline: '',
    location: '',
    industry: '',
    bio: ''
  });

  // Filters State
  const [filterLocation, setFilterLocation] = useState('');
  const [filterIndustry, setFilterIndustry] = useState('');
  const [appliedLocation, setAppliedLocation] = useState('');
  const [appliedIndustry, setAppliedIndustry] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const handleEditProfile = () => {
    setEditForm({
      name: profile?.name || user?.displayName || '',
      headline: profile?.headline || '',
      location: profile?.location || '',
      industry: profile?.industry || '',
      bio: profile?.bio || ''
    });
    setIsEditingProfile(true);
  };

  const handleCancelEdit = () => {
    const hasChanges = (
      editForm.name !== (profile?.name || user?.displayName || '') ||
      editForm.headline !== (profile?.headline || '') ||
      editForm.location !== (profile?.location || '') ||
      editForm.industry !== (profile?.industry || '') ||
      editForm.bio !== (profile?.bio || '')
    );

    if (hasChanges) {
      setShowCancelDialog(true);
    } else {
      setIsEditingProfile(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user || (!profile && !user.displayName)) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: editForm.name,
        headline: editForm.headline,
        location: editForm.location,
        industry: editForm.industry,
        bio: editForm.bio
      });
      setIsEditingProfile(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handlePolishBio = async () => {
    if (!editForm.bio.trim()) return;
    setIsPolishingBio(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: `Rewrite the following professional bio to make it sound more professional, punchy, and engaging for a networking app. Output ONLY the rewritten bio. Keep it under 400 characters. Here is the draft: "${editForm.bio}"`,
      });
      if (response.text) {
        setEditForm(prev => ({ ...prev, bio: response.text?.trim() || prev.bio }));
      }
    } catch (err) {
      console.error("AI Polish failed", err);
    } finally {
      setIsPolishingBio(false);
    }
  };

  useEffect(() => {
    // Top card synergy
    const topCard = discoverProfiles[discoverProfiles.length - 1]; // Array is `reverse().map()` so top card is the last in the array
    if (topCard && profile && !synergies[topCard.id]) {
      calculateSynergy(topCard);
    }
  }, [discoverProfiles, synergies, profile]);

  const calculateSynergy = async (target: UserProfile) => {
    if (!profile) return;
    setSynergies(prev => ({ ...prev, [target.id]: 'loading' }));
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `You are an expert career matchmaker. Analyze the synergy between these two professionals.
User 1 (The person browsing): Headline: ${profile.headline}, Industry: ${profile.industry}, Bio: ${profile.bio}, Skills: ${(profile.skills||[]).join(', ')}
User 2 (The potential match): Headline: ${target.headline}, Industry: ${target.industry}, Bio: ${target.bio}, Skills: ${(target.skills||[]).join(', ')}

Generate a synergy score from 1-100, and a ONE SENTENCE insight explaining why they should connect from User 1's perspective.`;
      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: prompt,
        config: { 
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: {
                type: Type.NUMBER,
                description: "A synergy score from 1 to 100"
              },
              insight: {
                type: Type.STRING,
                description: "A one sentence insight explaining why they should connect"
              }
            },
            required: ["score", "insight"]
          }
        }
      });
      const data = JSON.parse(response.text || '{}');
      if (data.score && data.insight) {
        setSynergies(prev => ({ ...prev, [target.id]: data }));
      } else {
        setSynergies(prev => ({ ...prev, [target.id]: 'error' }));
      }
    } catch {
      setSynergies(prev => ({ ...prev, [target.id]: 'error' }));
    }
  };

  const handleBlock = async (targetUserId: string) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'blocks'), {
        blockerId: user.uid,
        blockedId: targetUserId,
        createdAt: serverTimestamp()
      });

      // Close active chat IMMEDIATELY before deleting the underlying match,
      // giving React 1 tick to execute unmounts and destroy onSnapshot listener
      if (activeChat?.partner.id === targetUserId) {
        setActiveChat(null);
        await new Promise(resolve => setTimeout(resolve, 250));
      }

      // Remove any active matches
      const q = query(collection(db, 'matches'), where('users', 'array-contains', user.uid));
      const snap = await getDocs(q);
      for (const mDoc of snap.docs) {
        if (mDoc.data().users.includes(targetUserId)) {
          await deleteDoc(doc(db, 'matches', mDoc.id));
        }
      }

      // Filter from discover
      setDiscoverProfiles(prev => prev.filter(p => p.id !== targetUserId));
      setMatches(prev => prev.filter(m => m.partner.id !== targetUserId));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'blocks');
    }
  };

  const handleSeed = async () => {
    if (!user) return;
    try {
      // 1. Delete all blocks created by the current user
      const blocksQuery = query(collection(db, 'blocks'), where('blockerId', '==', user.uid));
      const blocksSnap = await getDocs(blocksQuery);
      for (const b of blocksSnap.docs) {
        await deleteDoc(doc(db, 'blocks', b.id));
      }

      // 2. Delete all blocks where the current user was blocked
      const blockedQuery = query(collection(db, 'blocks'), where('blockedId', '==', user.uid));
      const blockedSnap = await getDocs(blockedQuery);
      for (const b of blockedSnap.docs) {
        await deleteDoc(doc(db, 'blocks', b.id));
      }

      // 3. Delete all swipes by the current user
      const swipesQuery = query(collection(db, 'swipes'), where('swiperId', '==', user.uid));
      const swipesSnap = await getDocs(swipesQuery);
      for (const s of swipesSnap.docs) {
        await deleteDoc(doc(db, 'swipes', s.id));
      }

      // 4. Delete existing match connections
      const matchesQ = query(collection(db, 'matches'), where('users', 'array-contains', user.uid));
      const matchesSnap = await getDocs(matchesQ);
      for (const mDoc of matchesSnap.docs) {
        await deleteDoc(doc(db, 'matches', mDoc.id));
      }

      // 5. Update the mock data
      const mocks = [
        {
          id: 'mock_1',
          name: 'Mock Sarah Chen',
          headline: 'Senior Product Designer at Figma',
          picture: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&q=80',
          email: 'sarah@example.com',
          industry: 'Design',
          location: 'San Francisco, CA',
          bio: 'Crafting pixel-perfect interfaces by day, exploring indie coffee shops by night.',
          linkedinId: 'mock_li_1',
          isVerified: true,
          skills: ['UI/UX', 'Figma', 'Prototyping', 'User Research'],
          experience: [
            { company: 'Figma', title: 'Senior Product Designer', duration: '2021 - Present', description: 'Leading the design of collaborative toolsets.' },
            { company: 'Airbnb', title: 'Product Designer', duration: '2018 - 2021', description: 'Redesigned the guest booking flow.' }
          ],
          education: [
            { school: 'Rhode Island School of Design', degree: 'BFA Industrial Design', year: '2018' }
          ]
        },
        {
          id: 'mock_2',
          name: 'Mock Michael Rodriguez',
          headline: 'Software Engineer at Stripe',
          picture: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80',
          email: 'michael@example.com',
          industry: 'Engineering',
          location: 'New York, NY',
          bio: 'TypeScript enthusiast. Building scalable payments infrastructure. Catch me bouldering.',
          linkedinId: 'mock_li_2',
          isVerified: true,
          skills: ['TypeScript', 'Node.js', 'React', 'Distributed Systems'],
          experience: [
            { company: 'Stripe', title: 'Software Engineer', duration: '2022 - Present', description: 'Working on core payments infrastructure.' },
            { company: 'Shopify', title: 'Backend Engineer', duration: '2019 - 2022', description: 'Scaled checkout services for high-volume merchants.' }
          ],
          education: [
            { school: 'Georgia Institute of Technology', degree: 'BS Computer Science', year: '2019' }
          ]
        },
        {
          id: 'mock_3',
          name: 'Mock Elena Rostova',
          headline: 'Product Manager at Google',
          picture: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&q=80',
          email: 'elena@example.com',
          industry: 'Product Management',
          location: 'Seattle, WA',
          bio: 'Data-driven PM with a passion for user-centric products. I love hiking in the PNW.',
          linkedinId: 'mock_li_3',
          isVerified: true,
          skills: ['Product Strategy', 'Agile', 'Data Analysis', 'A/B Testing'],
          experience: [
            { company: 'Google', title: 'Product Manager', duration: '2020 - Present', description: 'Driving engagement metrics for Google Workspace products.' }
          ],
          education: [
            { school: 'Stanford University', degree: 'MBA', year: '2020' },
            { school: 'University of Washington', degree: 'BS Economics', year: '2016' }
          ]
        },
        {
          id: 'mock_4',
          name: 'Mock David Kim',
          headline: 'Venture Analyst at Sequoia',
          picture: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&q=80',
          email: 'david@example.com',
          industry: 'Venture Capital',
          location: 'Palo Alto, CA',
          bio: 'Always on the lookout for the next big thing. Let\'s talk about SaaS, AI and tennis.',
          linkedinId: 'mock_li_4',
          isVerified: true
        },
        {
          id: 'mock_5',
          name: 'Mock Aisha Patel',
          headline: 'Data Scientist at Airbnb',
          picture: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
          email: 'aisha@example.com',
          industry: 'Data Science',
          location: 'London, UK',
          bio: 'Turning complex datasets into compelling stories. Always up for a museum trip.',
          linkedinId: 'mock_li_5',
          isVerified: true
        },
        {
          id: 'mock_6',
          name: 'Mock James Wilson',
          headline: 'Marketing Director at Notion',
          picture: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&q=80',
          email: 'james@example.com',
          industry: 'Marketing',
          location: 'Austin, TX',
          bio: 'Growth hacker and community builder. Catch me at local concerts.',
          linkedinId: 'mock_li_6',
          isVerified: true
        }
      ];

      for (const m of mocks) {
        await updateDoc(doc(db, 'users', m.id), m).catch(async () => {
          await setDoc(doc(db, 'users', m.id), m);
        });
      }
      // Re-trigger load by reloading
      window.location.reload();
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch Discover Profiles
  useEffect(() => {
    if (!user || !profile || activeTab !== 'discover') return;

    const fetchProfiles = async () => {
      try {
        const constraints: any[] = [];
        if (appliedIndustry) {
          constraints.push(where('industry', '==', appliedIndustry));
        }

        const q = query(collection(db, 'users'), ...constraints, limit(100));
        const snapshot = await getDocs(q);
        
        const existingSwipes = await getDocs(query(collection(db, 'swipes'), where('swiperId', '==', user.uid)));
        const swipesData = existingSwipes.docs.map(d => d.data() as Swipe);
        const swipedIds = new Set(swipesData.map(d => d.swipedId));
        
        // Extract recent likes for historical affinity (grab up to 20 recent likes)
        const likedIds = swipesData
          .filter(d => d.type === 'like')
          .sort((a, b) => b.createdAt?.toMillis?.() - a.createdAt?.toMillis?.())
          .map(d => d.swipedId)
          .slice(0, 20);
        
        const blockerDocs = await getDocs(query(collection(db, 'blocks'), where('blockerId', '==', user.uid)));
        const blockedDocs = await getDocs(query(collection(db, 'blocks'), where('blockedId', '==', user.uid)));

        const blockedUserIds = new Set([
          ...blockerDocs.docs.map(d => d.data().blockedId),
          ...blockedDocs.docs.map(d => d.data().blockerId)
        ]);

        let filtered = snapshot.docs
          .map(doc => doc.data() as UserProfile)
          .filter(p => p.id !== user.uid && !swipedIds.has(p.id) && !blockedUserIds.has(p.id));

        if (appliedLocation) {
          filtered = filtered.filter(p => p.location?.toLowerCase().includes(appliedLocation.toLowerCase()));
        }
        
        // Fetch up to 20 past liked profiles for the algorithm
        let pastLikedProfiles: UserProfile[] = [];
        if (likedIds.length > 0) {
          try {
            // Need to split into chunks of 10 for Firestore 'in' queries
            const chunks = [];
            for (let i = 0; i < likedIds.length; i += 10) {
              chunks.push(likedIds.slice(i, i + 10));
            }
            
            const pastLikedPromises = chunks.map(chunk => 
              getDocs(query(collection(db, 'users'), where('id', 'in', chunk)))
            );
            const snapshots = await Promise.all(pastLikedPromises);
            snapshots.forEach(snap => {
              snap.docs.forEach(d => pastLikedProfiles.push(d.data() as UserProfile));
            });
          } catch (e) {
            console.warn("Failed to load historical liked profiles for matching algorithm", e);
          }
        }

        // Apply advanced matching algorithm ranking
        const scoredProfiles = filtered.map(candidate => ({
          profile: candidate,
          score: calculateAdvancedMatchScore(candidate, profile, pastLikedProfiles)
        }));

        // Sort descending by score, ascending by original order implicitly if scores match
        // Note: The swiper deck displays the top card as the LAST element in the array, so we want the 
        // highest scored profiles at the END of the array so they are drawn first.
        scoredProfiles.sort((a, b) => a.score - b.score);
        
        setDiscoverProfiles(scoredProfiles.map(s => s.profile));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    };

    fetchProfiles();
  }, [user, profile, activeTab, appliedLocation, appliedIndustry]);

  // Sub to Matches
  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'matches'), where('users', 'array-contains', user.uid));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const blockerDocs = await getDocs(query(collection(db, 'blocks'), where('blockerId', '==', user.uid)));
      const blockedDocs = await getDocs(query(collection(db, 'blocks'), where('blockedId', '==', user.uid)));

      const blockedUserIds = new Set([
        ...blockerDocs.docs.map(d => d.data().blockedId),
        ...blockedDocs.docs.map(d => d.data().blockerId)
      ]);

      const matchPromises = snapshot.docs.map(async (mDoc) => {
        const matchData = mDoc.data() as Match;
        const partnerId = matchData.users.find(id => id !== user.uid);
        if (!partnerId || blockedUserIds.has(partnerId)) return null;
        
        const partnerDoc = await getDoc(doc(db, 'users', partnerId));
        if (!partnerDoc.exists()) return null;
        
        return {
          id: mDoc.id,
          ...matchData,
          partner: partnerDoc.data() as UserProfile
        };
      });

      const resolved = (await Promise.all(matchPromises)).filter(Boolean) as any[];
      // Deduplicate by partner ID in case of historical duplicate data
      const uniqueMatches = Array.from(new Map(resolved.map(m => [m.partner.id, m])).values());
      setMatches(uniqueMatches.sort((a, b) => (b.lastMessageAt?.seconds || 0) - (a.lastMessageAt?.seconds || 0)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'matches');
    });

    return unsubscribe;
  }, [user]);

  const handleSwipe = async (targetUserId: string, direction: 'left' | 'right') => {
    if (!user) return;

    try {
      // Record Swipe
      await addDoc(collection(db, 'swipes'), {
        swiperId: user.uid,
        swipedId: targetUserId,
        type: direction === 'right' ? 'like' : 'pass',
        createdAt: serverTimestamp()
      });

      // Remove from deck
      setDiscoverProfiles(prev => prev.filter(p => p.id !== targetUserId));

      // Check for mutual match
      if (direction === 'right') {
        const q = query(
          collection(db, 'swipes'),
          where('swiperId', '==', targetUserId),
          where('swipedId', '==', user.uid),
          where('type', '==', 'like')
        );
        const mutualSwipe = await getDocs(q);

        if (!mutualSwipe.empty) {
          // Check if a match already exists
          const existingMatchQ = query(
            collection(db, 'matches'), 
            where('users', 'array-contains', user.uid)
          );
          const existingMatchesSnap = await getDocs(existingMatchQ);
          const alreadyMatched = existingMatchesSnap.docs.some(doc => {
            const data = doc.data();
            return data.users && data.users.includes(targetUserId);
          });

          if (!alreadyMatched) {
            // Create Match
            const matchData = {
              users: [user.uid, targetUserId],
              createdAt: serverTimestamp()
            };
            await addDoc(collection(db, 'matches'), matchData);
            
            // Show notification
            const partner = discoverProfiles.find(p => p.id === targetUserId);
            if (partner) setMatchNotification(partner);
          }
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'swipes');
    }
  };

  const handleSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || discoverProfiles.length === 0) return;
    
    setIsSearching(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `You are a semantic search matching agent. Rank these profiles based on the user's intent: "${searchQuery}"
Profiles:
${discoverProfiles.map(p => `ID:${p.id} Name:${p.name} Headline:${p.headline} Industry:${p.industry} Bio:${p.bio} Skills:${(p.skills||[]).join(', ')}`).join('\n')}`;
      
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
            description: "A JSON array of strings containing the Profile IDs ordered STRICTLY from MOST relevant to LEAST relevant."
          }
        }
      });
      const rankedIds = JSON.parse(response.text || '[]');
      
      if (Array.isArray(rankedIds) && rankedIds.length > 0) {
        setDiscoverProfiles(prev => {
          const idMap = new Map(prev.map(p => [p.id, p]));
          const newOrder = rankedIds.filter((id): id is string => typeof id === 'string' && idMap.has(id)).map(id => idMap.get(id)!);
          const missing = prev.filter(p => !rankedIds.includes(p.id));
          return [...newOrder, ...missing];
        });
      }
    } catch(err) {
      console.error(err);
    } finally {
      setIsSearching(false);
      setSearchQuery('');
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <RefreshCcw className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (user && !profile) {
    return <Onboarding user={user} linkLinkedIn={linkLinkedIn} />;
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50 dark:bg-zinc-950 transition-colors">
      {/* Tab Content */}
      <main className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {activeTab === 'discover' && (
            <motion.div
              key="discover"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="h-full"
            >
              {/* Semantic Search and Filters */}
              <div className="absolute top-4 left-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
                <form onSubmit={handleSemanticSearch} className="flex gap-2 pointer-events-auto">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      type="text"
                      placeholder="E.g. Seeking a React dev for FinTech..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="pl-9 pr-4 rounded-full bg-white/90 dark:bg-zinc-900/90 dark:text-zinc-100 backdrop-blur border-gray-200 dark:border-zinc-800 shadow-sm focus-visible:ring-blue-500"
                      disabled={isSearching}
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="rounded-full bg-blue-600 hover:bg-blue-700 w-10 p-0 flex-shrink-0 shadow-sm"
                    disabled={isSearching || !searchQuery.trim()}
                  >
                    {isSearching ? <RefreshCcw className="h-4 w-4 animate-spin text-white" /> : <Sparkles className="h-4 w-4 text-white" />}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "rounded-full w-10 p-0 flex-shrink-0 shadow-sm border-gray-200 bg-white/90 backdrop-blur transition-colors",
                      showFilters ? "bg-blue-50 text-blue-600 border-blue-200" : "text-gray-600"
                    )}
                    onClick={() => setShowFilters(!showFilters)}
                  >
                    <Filter className="h-4 w-4" />
                  </Button>
                </form>
                
                <AnimatePresence>
                  {showFilters && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="pointer-events-auto bg-white/90 dark:bg-zinc-900/95 backdrop-blur-md rounded-2xl p-4 shadow-xl border border-gray-200 dark:border-zinc-800 flex flex-col gap-3"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Region or City</Label>
                          <Input
                            placeholder="e.g. Seattle, WA"
                            value={filterLocation}
                            onChange={e => setFilterLocation(e.target.value)}
                            className="bg-white dark:bg-zinc-900"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Industry</Label>
                          <Input
                            placeholder="e.g. Design"
                            value={filterIndustry}
                            onChange={e => setFilterIndustry(e.target.value)}
                            className="bg-white dark:bg-zinc-900"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 justify-end mt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setFilterLocation('');
                            setFilterIndustry('');
                            setAppliedLocation('');
                            setAppliedIndustry('');
                            setShowFilters(false);
                          }}
                        >
                          Clear
                        </Button>
                        <Button
                          size="sm"
                          className="bg-gray-900 text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
                          onClick={() => {
                            setAppliedLocation(filterLocation);
                            setAppliedIndustry(filterIndustry);
                            setShowFilters(false);
                          }}
                        >
                          Apply Filters
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {discoverProfiles.length > 0 ? (
                <div className="relative h-full flex flex-col pt-16">
                  <div className="relative flex-1">
                    {discoverProfiles.slice(0, 3).reverse().map((p) => (
                      <SwipeCard 
                        key={p.id} 
                        profile={p} 
                        onSwipe={(dir) => handleSwipe(p.id, dir)} 
                        onBlock={() => handleBlock(p.id)}
                        onInfoClick={() => setInfoModalProfile(p)}
                        synergy={synergies[p.id]}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 bg-slate-50 dark:bg-zinc-950 overflow-y-auto w-full">
                  <div className="max-w-md w-full flex flex-col items-center text-center space-y-8 py-8">
                    <div className="relative">
                      <div className="absolute -inset-4 bg-blue-100 dark:bg-blue-900/20 rounded-full blur-xl opacity-60"></div>
                      <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl shadow-xl relative z-10 border border-blue-50 dark:border-zinc-800">
                        <Users className="h-16 w-16 text-blue-500 mb-4 mx-auto" />
                        <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2">You caught up!</h3>
                        <p className="text-slate-500 dark:text-zinc-400 mb-6 px-4">There are no more professionals matching your current filters in your area. Change your filters or check back later!</p>
                        <div className="w-full">
                          <MiniGame />
                        </div>
                        <div className="mt-8 flex justify-center gap-3 relative z-20">
                          <Button variant="outline" className="border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-zinc-700 dark:text-blue-400 dark:hover:bg-zinc-800 rounded-full font-bold px-6" onClick={() => window.location.reload()}>
                            <RefreshCcw className="h-4 w-4 mr-2" /> Refresh
                          </Button>
                          <Button variant="secondary" className="rounded-full shadow-sm" onClick={handleSeed}>Seed Mock Data</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'matches' && (
            <motion.div
              key="matches"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="h-full"
            >
              {activeChat ? (
                <ErrorBoundary fallback={
                  <div className="flex h-full flex-col justify-center items-center text-center p-6 space-y-4">
                    <p className="text-gray-500 dark:text-gray-400">This chat is no longer available.</p>
                    <Button onClick={() => setActiveChat(null)}>Return to Matches</Button>
                  </div>
                }>
                  <Chat 
                    matchId={activeChat.matchId} 
                    partner={activeChat.partner} 
                    onBack={() => setActiveChat(null)} 
                    onBlock={() => handleBlock(activeChat.partner.id)}
                    onViewProfile={() => setInfoModalProfile(activeChat.partner)}
                    synergy={synergies[activeChat.partner.id]}
                  />
                </ErrorBoundary>
              ) : (
                <div className="h-full bg-slate-50 dark:bg-zinc-950 p-4 overflow-y-auto">
                  <h2 className="mb-6 text-2xl font-bold text-gray-900 dark:text-gray-100">Matches</h2>
                  <div className="space-y-4">
                    {matches.length > 0 ? (
                      <div className="space-y-2">
                        {matches.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setActiveChat({ matchId: m.id, partner: m.partner })}
                            className="flex w-full items-center gap-4 rounded-2xl bg-white dark:bg-zinc-900/40 p-4 transition-all hover:bg-gray-50 dark:hover:bg-zinc-900 hover:shadow-md active:scale-[0.98] border border-transparent shadow-sm dark:border-zinc-800/50"
                          >
                            <div className="relative">
                              <Avatar className="h-14 w-14 border-2 border-white dark:border-zinc-800 shadow-sm">
                                <AvatarImage src={m.partner.picture} />
                                <AvatarFallback className="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 font-medium">{m.partner.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              {!m.lastMessage && (
                                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-blue-500 border-2 border-white dark:border-zinc-950 rounded-full"></span>
                              )}
                            </div>
                            <div className="flex-1 text-left min-w-0">
                              <div className="flex items-center gap-1.5 truncate mb-0.5">
                                <h4 className="font-semibold text-gray-900 dark:text-gray-100 truncate">{m.partner.name}</h4>
                                {m.partner.isVerified && <BadgeCheck className="h-4 w-4 text-blue-400 flex-shrink-0" />}
                              </div>
                              <p className={cn(
                                "text-sm line-clamp-1 break-words",
                                !m.lastMessage ? "text-blue-600 dark:text-blue-400 font-medium" : "text-gray-500 dark:text-gray-400"
                              )}>
                                {m.lastMessage || `New match! Say hello to ${m.partner.name.split(' ')[0]} 👋`}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-4">
                        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-8 shadow-xl border border-blue-50 dark:border-zinc-800 w-full max-w-sm text-center">
                          <MessageSquare className="h-12 w-12 text-blue-500 mb-4 mx-auto" />
                          <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">No active matches</h3>
                          <p className="text-gray-500 dark:text-zinc-400 mb-8 max-w-[250px] mx-auto text-sm">You haven't formed any connections yet. Keep swiping on the Discover tab to build your network.</p>
                          <MiniGame />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-full overflow-y-auto bg-white dark:bg-zinc-950 p-6"
            >
              <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You have unsaved changes in your profile. Are you sure you want to discard them?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel variant="outline" size="default">Keep Editing</AlertDialogCancel>
                    <AlertDialogAction 
                      variant="destructive"
                      size="default"
                      onClick={() => {
                        setShowCancelDialog(false);
                        setIsEditingProfile(false);
                      }}
                    >
                      Discard Changes
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <div className="flex flex-col items-center space-y-6">
                <div className="relative">
                  <Avatar className="h-32 w-32 border-4 border-white shadow-xl">
                    <AvatarImage src={profile?.picture} />
                    <AvatarFallback className="bg-blue-600 text-3xl font-bold text-white uppercase">
                      {profile?.name?.substring(0,2) || user.displayName?.substring(0,2)}
                    </AvatarFallback>
                  </Avatar>
                  {isEditingProfile ? (
                    <Label className="absolute -bottom-2 -right-2 rounded-full bg-indigo-600 p-2 text-white shadow-lg cursor-pointer hover:bg-indigo-700 transition">
                      <Camera className="h-5 w-5" />
                      <Input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.readAsDataURL(file);
                            reader.onload = async (event) => {
                              const img = new Image();
                              img.src = event.target?.result as string;
                              img.onload = async () => {
                                const canvas = document.createElement('canvas');
                                const MAX_WIDTH = 400;
                                const MAX_HEIGHT = 400;
                                let width = img.width;
                                let height = img.height;
                                
                                if (width > height) {
                                  if (width > MAX_WIDTH) {
                                    height *= MAX_WIDTH / width;
                                    width = MAX_WIDTH;
                                  }
                                } else {
                                  if (height > MAX_HEIGHT) {
                                    width *= MAX_HEIGHT / height;
                                    height = MAX_HEIGHT;
                                  }
                                }
                                canvas.width = width;
                                canvas.height = height;
                                const ctx = canvas.getContext('2d');
                                ctx?.drawImage(img, 0, 0, width, height);
                                const base64String = canvas.toDataURL('image/jpeg', 0.8);
                                
                                try {
                                  await updateDoc(doc(db, 'users', user.uid), {
                                    picture: base64String
                                  });
                                } catch (err) {
                                  handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
                                }
                              };
                            };
                          }
                        }} 
                      />
                    </Label>
                  ) : (
                    <div className="absolute -bottom-2 -right-2 rounded-full bg-blue-600 p-2 text-white shadow-lg">
                      <Linkedin className="h-5 w-5" />
                    </div>
                  )}
                </div>

                {isEditingProfile ? (
                  <div className="w-full space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="name">Name</Label>
                      <Input 
                        id="name" 
                        value={editForm.name} 
                        onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))} 
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="headline">Headline</Label>
                      <Input 
                        id="headline" 
                        value={editForm.headline} 
                        onChange={(e) => setEditForm(prev => ({ ...prev, headline: e.target.value }))} 
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="industry">Industry</Label>
                        <Input 
                          id="industry" 
                          value={editForm.industry} 
                          onChange={(e) => setEditForm(prev => ({ ...prev, industry: e.target.value }))} 
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="location">Location</Label>
                        <Input 
                          id="location" 
                          value={editForm.location} 
                          onChange={(e) => setEditForm(prev => ({ ...prev, location: e.target.value }))} 
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="bio">Bio</Label>
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm" 
                          className="h-7 text-xs text-blue-600 border-blue-200 hover:bg-blue-50"
                          onClick={handlePolishBio}
                          disabled={isPolishingBio || !editForm.bio.trim()}
                        >
                          <Sparkles className="mr-1.5 h-3 w-3" /> 
                          {isPolishingBio ? "Polishing..." : "Polish with AI"}
                        </Button>
                      </div>
                      <Textarea 
                        id="bio" 
                        rows={4}
                        maxLength={500}
                        placeholder="Tell others about yourself..."
                        value={editForm.bio} 
                        onChange={(e) => setEditForm(prev => ({ ...prev, bio: e.target.value }))} 
                      />
                      <div className="text-right text-xs text-gray-500 mt-1">
                        {editForm.bio.length} / 500
                      </div>
                    </div>
                    
                    <div className="flex gap-3 pt-6 pb-2">
                      <Button 
                        variant="secondary" 
                        className="w-full border-2 border-gray-300 font-bold text-gray-700 hover:bg-gray-200" 
                        onClick={handleCancelEdit}
                      >
                        <X className="mr-2 h-4 w-4" /> Cancel Changes
                      </Button>
                      <Button className="w-full bg-blue-600 hover:bg-blue-700 font-bold text-white shadow-md" onClick={handleSaveProfile}>
                        <Check className="mr-2 h-4 w-4" /> Save Profile
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="text-center space-y-3 relative">
                      <div className="absolute right-0 top-0">
                        <ThemeToggle />
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-2">
                          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{profile?.name || user.displayName}</h2>
                          {profile?.isVerified && <BadgeCheck className="h-6 w-6 text-blue-400" />}
                        </div>
                        <p className="text-blue-600 dark:text-blue-400 font-medium">{profile?.headline || 'Professional profile not yet linked'}</p>
                      </div>
                      
                      <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                        {profile?.industry && <Badge variant="secondary" className="bg-gray-100 dark:bg-zinc-800 font-normal">{profile.industry}</Badge>}
                        {profile?.location && <span>📍 {profile.location}</span>}
                      </div>

                      {profile?.bio && (
                        <p className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 italic">
                          "{profile.bio}"
                        </p>
                      )}
                    </div>

                    <div className="w-full space-y-4 pt-4">
                      {!profile ? (
                        <Button 
                          className="w-full bg-blue-600 py-6 text-lg font-bold shadow-lg hover:bg-blue-700"
                          onClick={linkLinkedIn}
                        >
                          <Linkedin className="mr-2 h-5 w-5" />
                          Connect LinkedIn
                        </Button>
                      ) : (
                        <>
                          <Card className="border-blue-100 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-900/10">
                            <CardContent className="p-4 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                {profile.linkedinId ? (
                                  <>
                                    <Badge variant="outline" className="border-blue-300 dark:border-blue-800 bg-white dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center gap-1">
                                      <Linkedin className="h-3 w-3" /> LinkedIn Verified
                                    </Badge>
                                    <p className="text-xs text-blue-700 dark:text-blue-500 font-medium hidden sm:block">Synced</p>
                                  </>
                                ) : profile.isVerified ? (
                                  <>
                                    <Badge variant="outline" className="border-blue-300 dark:border-blue-800 bg-white dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center gap-1">
                                      <BadgeCheck className="h-3 w-3" /> ID Verified
                                    </Badge>
                                    <p className="text-xs text-blue-700 dark:text-blue-500 font-medium hidden sm:block">Secured via AI</p>
                                  </>
                                ) : (
                                  <Badge variant="outline" className="border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400">
                                    Unverified
                                  </Badge>
                                )}
                              </div>
                              <Button variant="ghost" size="sm" onClick={handleEditProfile} className="h-8 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50">
                                <Edit3 className="mr-2 h-4 w-4" /> Edit
                              </Button>
                            </CardContent>
                          </Card>
                        </>
                      )}

                      <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-2xl border dark:border-zinc-800 bg-gray-50 dark:bg-zinc-900/50 p-4 text-center">
                          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{matches.length}</p>
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Matches</p>
                        </div>
                        <div className="rounded-2xl border dark:border-zinc-800 bg-gray-50 dark:bg-zinc-900/50 p-4 text-center">
                          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">Premium</p>
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</p>
                        </div>
                      </div>

                      <Button variant="outline" className="w-full text-red-600 dark:text-red-500 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400" onClick={logout}>
                        <LogOut className="mr-2 h-4 w-4" />
                        Sign Out
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Navigation Bar */}
      <nav className="border-t bg-white dark:bg-zinc-950 dark:border-zinc-800 px-6 py-4 shadow-top">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
          <TabsList className="grid w-full grid-cols-3 bg-transparent">
            <TabsTrigger value="discover" className="rounded-full data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-indigo-900/50 data-[state=active]:text-blue-700 dark:data-[state=active]:text-indigo-300 text-gray-500 dark:text-zinc-400">
              <Users className="h-6 w-6" />
            </TabsTrigger>
            <TabsTrigger value="matches" className="rounded-full data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-indigo-900/50 data-[state=active]:text-blue-700 dark:data-[state=active]:text-indigo-300 text-gray-500 dark:text-zinc-400">
              <MessageSquare className="h-6 w-6" />
            </TabsTrigger>
            <TabsTrigger value="profile" className="rounded-full data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-indigo-900/50 data-[state=active]:text-blue-700 dark:data-[state=active]:text-indigo-300 text-gray-500 dark:text-zinc-400">
              <UserIcon className="h-6 w-6" />
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </nav>

      {/* Match Notification Modal */}
      <AnimatePresence>
        {matchNotification && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="flex w-full max-w-sm flex-col items-center space-y-8 bg-gradient-to-br from-blue-700 to-indigo-800 p-8 text-center text-white rounded-3xl shadow-2xl"
            >
              <h2 className="text-4xl font-black italic tracking-tighter">It's a Connection!</h2>
              <div className="flex items-center -space-x-4">
                <Avatar className="h-24 w-24 border-4 border-white dark:border-zinc-900 shadow-xl">
                  <AvatarImage src={user.photoURL || undefined} />
                </Avatar>
                <Avatar className="h-24 w-24 border-4 border-white dark:border-zinc-900 shadow-xl">
                  <AvatarImage src={matchNotification.picture} />
                </Avatar>
              </div>
              <p className="text-lg">You and <span className="font-bold">{matchNotification.name.split(' ')[0]}</span> just matched professionally.</p>
              <div className="w-full space-y-3">
                <Button 
                  className="w-full bg-white font-bold text-blue-700 hover:bg-gray-100" 
                  onClick={() => {
                    setMatchNotification(null);
                    setActiveTab('matches');
                  }}
                >
                  Send a Message
                </Button>
                <Button variant="ghost" className="w-full text-white/70 hover:text-white" onClick={() => setMatchNotification(null)}>
                  Keep Swiping
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Profile Info Modal */}
      <AnimatePresence>
        {infoModalProfile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setInfoModalProfile(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-md flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl max-h-[85vh] border dark:border-zinc-800"
            >
              <div className="relative h-64 shrink-0 bg-gray-200 dark:bg-zinc-800">
                <img 
                  src={infoModalProfile.picture || `https://picsum.photos/seed/${infoModalProfile.name}/400/300`} 
                  alt={infoModalProfile.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/80 to-transparent p-6 flex flex-col justify-end">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold text-white">{infoModalProfile.name}</h2>
                    {infoModalProfile.isVerified && <BadgeCheck className="h-6 w-6 text-blue-400" />}
                  </div>
                  <p className="text-gray-200">{infoModalProfile.headline}</p>
                </div>
                <button 
                  onClick={() => setInfoModalProfile(null)}
                  className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md hover:bg-black/60 transition-colors border border-white/20"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">Location & Industry</h3>
                  <div className="flex gap-4">
                    <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 font-medium">
                      <MapPin className="h-4 w-4" />
                      <span>{infoModalProfile.location || 'Not specified'}</span>
                    </div>
                    {infoModalProfile.industry && (
                      <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 font-medium">
                        <Briefcase className="h-4 w-4" />
                        <span>{infoModalProfile.industry}</span>
                      </div>
                    )}
                  </div>
                </div>

                {infoModalProfile.bio && (
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-2">About</h3>
                    <p className="text-gray-700 leading-relaxed whitespace-pre-line">{infoModalProfile.bio}</p>
                  </div>
                )}

                {infoModalProfile.skills && infoModalProfile.skills.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-3">Skills & Expertise</h3>
                    <div className="flex flex-wrap gap-2">
                      {infoModalProfile.skills.map((skill, index) => (
                        <div key={index} className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium border border-blue-100 shadow-sm">
                          {skill}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {infoModalProfile.experience && infoModalProfile.experience.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">Experience</h3>
                    <div className="space-y-4">
                      {infoModalProfile.experience.map((exp, index) => (
                        <div key={index} className="flex gap-4">
                          <div className="mt-1 flex-shrink-0">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-500 dark:bg-zinc-800 dark:text-gray-400">
                              <Building2 className="h-5 w-5" />
                            </div>
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-gray-100">{exp.title}</h4>
                            <p className="text-sm font-medium text-blue-600 dark:text-blue-400">{exp.company}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{exp.duration}</p>
                            {exp.description && (
                              <p className="text-sm text-gray-700 dark:text-gray-300 mt-2 leading-relaxed">{exp.description}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {infoModalProfile.education && infoModalProfile.education.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">Education</h3>
                    <div className="space-y-4">
                      {infoModalProfile.education.map((edu, index) => (
                        <div key={index} className="flex gap-4">
                          <div className="mt-1 flex-shrink-0">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-500 dark:bg-zinc-800 dark:text-gray-400">
                              <GraduationCap className="h-5 w-5" />
                            </div>
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-gray-100">{edu.school}</h4>
                            <p className="text-sm text-gray-700 dark:text-gray-300">{edu.degree}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{edu.year}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
