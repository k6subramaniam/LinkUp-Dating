
import React, { useState, useEffect, createContext, useContext } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  User 
} from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signInWithEmail: (e: string, p: string) => Promise<void>;
  signUpWithEmail: (e: string, p: string) => Promise<void>;
  logout: () => Promise<void>;
  linkLinkedIn: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Fetch or subscribe to profile
        const unsubProfile = onSnapshot(doc(db, 'users', user.uid), 
          (doc) => {
            if (doc.exists()) {
              setProfile(doc.data() as UserProfile);
            } else {
              setProfile(null);
            }
            setLoading(false);
          }, 
          (error: any) => {
            // Log but don't strictly crash if it's a permission abort during logout
            if (error.code !== 'permission-denied') {
              console.error("Profile snapshot error:", error);
            }
            setLoading(false);
          }
        );
        return () => unsubProfile();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signInWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const signUpWithEmail = async (email: string, pass: string) => {
    await createUserWithEmailAndPassword(auth, email, pass);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const linkLinkedIn = async () => {
    try {
      const response = await fetch('/api/auth/linkedin/url');
      const data = await response.json();
      
      // If the user hasn't set up LinkedIn credentials yet, use mock sync
      if (!response.ok || data.error === 'LINKEDIN_CLIENT_ID not configured') {
        console.warn('LinkedIn credentials missing. Using mock LinkedIn data for testing.');
        if (user) {
          const profileData: UserProfile = {
            id: user.uid,
            name: user.displayName || 'Mock LinkedIn User',
            picture: user.photoURL || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&q=80',
            email: user.email || 'mock@example.com',
            headline: 'Senior Executive (Mock LinkedIn)',
            linkedinId: 'mock_linkedin_' + user.uid,
            industry: 'Technology',
            location: 'San Francisco, CA',
            bio: 'This is a mock LinkedIn profile synced successfully.',
            experience: [],
            education: [],
            skills: ['React', 'TypeScript', 'Node.js'],
            isVerified: true,
          };
          await setDoc(doc(db, 'users', user.uid), profileData, { merge: true });
        }
        return;
      }
      
      const authWindow = window.open(data.url, 'linkedin_oauth', 'width=600,height=700');
      
      const handleMessage = async (event: MessageEvent) => {
        if (!event.origin.endsWith('.run.app') && !event.origin.includes('localhost')) return;
        
        if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
          // Fetch the synced profile from our server (it sets a cookie)
          const meRes = await fetch('/api/auth/me');
          if (meRes.ok) {
            const linkedinUser = await meRes.json();
            
            // Upsert into Firestore linked to current Firebase user
            if (user) {
              const profileData: UserProfile = {
                id: user.uid,
                name: linkedinUser.name,
                picture: linkedinUser.picture,
                email: linkedinUser.email || user.email || '',
                headline: linkedinUser.headline || 'Professional',
                linkedinId: linkedinUser.id,
                experience: [],
                education: [],
                skills: [],
              };
              await setDoc(doc(db, 'users', user.uid), profileData, { merge: true });
            }
          }
          window.removeEventListener('message', handleMessage);
        }
      };

      window.addEventListener('message', handleMessage);
    } catch (error) {
      console.error('LinkedIn Link Error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signInWithEmail, signUpWithEmail, logout, linkLinkedIn }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
