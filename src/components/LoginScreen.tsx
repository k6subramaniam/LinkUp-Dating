import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Linkedin } from 'lucide-react';
import { Logo } from './Logo';

export function LoginScreen() {
  const { signIn, signInWithEmail, signUpWithEmail } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password);
      }
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password login is currently locked by Google Firebase! To use Kumar.subramaniam@hotmail.com to create an account, you MUST click the "Firebase Console" link earlier in our chat, go to Authentication > Sign-in method > Add new provider, and enable "Email/Password". Until you do that, only "Authenticate Backend with Google" will work.'
        );
      } else {
        setError(err.message || 'Authentication failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-blue-700 to-indigo-800 p-6 text-white pb-16">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl bg-white text-blue-700 shadow-xl p-3">
          <Logo className="h-full w-full drop-shadow-sm" />
        </div>
        <div className="space-y-2">
          <h1 className="text-4xl font-extrabold tracking-tight">LinkUp</h1>
          <p className="text-blue-100 italic">Where professional ambition meets personal connection.</p>
        </div>

        <div className="space-y-6 pt-4">
          <div className="bg-white/10 rounded-lg p-4 text-sm text-blue-100 text-left border border-white/20">
            <span className="font-bold flex items-center mb-1">
              <Linkedin className="h-4 w-4 mr-1" /> LinkedIn Integration Active
            </span>
            Create your secure backend database session. You will be prompted to import your LinkedIn profile immediately on the next screen!
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4 bg-white/10 p-6 rounded-xl border border-white/20 backdrop-blur-sm">
            <div className="space-y-4 text-left">
              <div className="space-y-1">
                <Label htmlFor="email" className="text-blue-50">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder="Kumar.subramaniam@hotmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-white/90 text-gray-900 border-white/50 placeholder:text-gray-400"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="password" className="text-blue-50">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-white/90 text-gray-900 border-white/50"
                  minLength={6}
                />
              </div>
            </div>

            {error && (
              <div className="text-red-200 text-sm bg-red-900/30 p-2 rounded text-left">
                {error}
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={loading}
              className="w-full bg-white font-bold text-blue-700 hover:bg-gray-100"
            >
              {loading ? "Authenticating..." : (isLogin ? "Step 1: Sign In" : "Step 1: Create Account")}
            </Button>

            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="mt-2 text-sm text-blue-200 hover:text-white underline underline-offset-2"
            >
              {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </form>

          <div className="relative pt-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/20" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-gradient-to-r from-[#2045ab] to-[#24429e] px-2 text-blue-200">
                Or Use Quick Access
              </span>
            </div>
          </div>

          <div className="bg-white/10 rounded-lg p-4 text-xs text-blue-100 text-left border border-white/20">
            <strong>Pro Tip:</strong> You can click the Google button below to instantly safely create the backend session using your AI Studio workspace email. You will still use your <strong>hotmail.ca</strong> address on the very next screen to log into LinkedIn!
          </div>

          <Button 
            variant="outline"
            size="lg" 
            className="w-full bg-transparent border-white/40 text-white hover:bg-white/10 hover:text-white" 
            onClick={signIn}
            type="button"
          >
            Authenticate Backend with Google
          </Button>
        </div>
      </div>
    </div>
  );
}
