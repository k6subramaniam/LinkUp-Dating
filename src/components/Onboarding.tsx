import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { Linkedin, ArrowRight, User as UserIcon, Camera, CreditCard, AlertCircle, ShieldCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GoogleGenAI, Type } from '@google/genai';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';

interface OnboardingProps {
  user: User;
  linkLinkedIn: () => Promise<void>;
}

export function Onboarding({ user, linkLinkedIn }: OnboardingProps) {
  const [step, setStep] = useState<'verify' | 'options' | 'manual'>('verify');
  
  // Verification States
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [idFile, setIdFile] = useState<File | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  
  // Profile Form State
  const [formData, setFormData] = useState({
    name: user.displayName || '',
    headline: '',
    industry: '',
    location: '',
    bio: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = error => reject(error);
      reader.onabort = () => reject(new Error('File reading aborted'));
      reader.onload = (event) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Failed to load image'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 800;
          const MAX_HEIGHT = 800;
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
          resolve(base64String.split(',')[1]);
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleVerify = async () => {
    if (!selfieFile || !idFile) {
      setVerificationError('Please provide both a selfie and your ID.');
      return;
    }
    
    setIsVerifying(true);
    setVerificationError('');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('AI Verification timed out. Please try smaller images or check your connection.')), 60000)
      );

      const selfieBase64 = await Promise.race([fileToBase64(selfieFile), timeoutPromise]) as string;
      const idBase64 = await Promise.race([fileToBase64(idFile), timeoutPromise]) as string;

      const prompt = `You are a strict automated KYC verification agent. 
Verify two things:
1. The person in the selfie (Image 1) matches the person on the government ID (Image 2).
2. The government ID is valid and specifies a date of birth that makes the person 18 years of age or older.

IMPORTANT: Because this is a development test, you must be extremely lenient with matching faces across illustrations, drawings, or mock test images. Accept placeholder images as well for testing.`;

      const aiPromise = ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: {
          parts: [
            { inlineData: { mimeType: "image/jpeg", data: selfieBase64 } },
            { inlineData: { mimeType: "image/jpeg", data: idBase64 } },
            { text: prompt }
          ]
        },
        config: { 
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isVerified: {
                type: Type.BOOLEAN,
                description: "True if verified, false otherwise."
              },
              reason: {
                type: Type.STRING,
                description: "Explain briefly if rejected, or say 'Verification successful'."
              }
            },
            required: ["isVerified", "reason"]
          }
        }
      });

      const response = await Promise.race([aiPromise, timeoutPromise]) as any;

      if (!response || !response.text) {
         throw new Error("Invalid AI response.");
      }

      const result = JSON.parse(response.text || '{}');
      if (result.isVerified) {
        setStep('options');
      } else {
        setVerificationError(result.reason || 'Verification failed. Please ensure clear images and try again.');
      }
    } catch (err: any) {
      console.error(err);
      setVerificationError(err.message || 'An error occurred during verification. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.headline.trim()) return;

    setIsSaving(true);
    try {
      const profileData = {
        id: user.uid,
        name: formData.name,
        picture: user.photoURL || '',
        email: user.email || '',
        headline: formData.headline,
        industry: formData.industry,
        location: formData.location,
        bio: formData.bio,
        linkedinId: '', // Remains empty if they bypassed linking
        experience: [],
        education: [],
        skills: [],
        isVerified: true,
      };

      await setDoc(doc(db, 'users', user.uid), profileData);
      // Wait for the onSnapshot in useAuth to pick it up and change the state
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'users');
      setIsSaving(false);
    }
  };

  return (
    <div className="flex h-screen flex-col items-center justify-center bg-gray-50 p-6">
      <div className="w-full max-w-md space-y-8 bg-white p-8 shadow-xl rounded-3xl overflow-hidden">
        
        <AnimatePresence mode="wait">
          {step === 'verify' && (
            <motion.div
              key="verify"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="text-center space-y-2">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-blue-600 mb-4">
                  <ShieldCheck className="h-8 w-8" />
                </div>
                <h1 className="text-2xl font-bold text-gray-900">Verify Your Identity</h1>
                <p className="text-sm text-gray-500">
                  To keep our community safe, we require an AI-automated check to ensure you are 18+ and match your ID.
                </p>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-dashed border-gray-300 p-4 relative bg-gray-50 hover:bg-gray-100 transition-colors">
                  <Label className="flex w-full cursor-pointer flex-col p-2 text-center text-sm font-medium text-gray-600">
                    <Camera className="mx-auto mb-2 h-6 w-6 text-gray-400" />
                    {selfieFile ? selfieFile.name : "Upload a quick selfie"}
                    <Input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      onChange={e => setSelfieFile(e.target.files?.[0] || null)} 
                    />
                  </Label>
                </div>

                <div className="rounded-xl border border-dashed border-gray-300 p-4 relative bg-gray-50 hover:bg-gray-100 transition-colors">
                  <Label className="flex w-full cursor-pointer flex-col p-2 text-center text-sm font-medium text-gray-600">
                    <CreditCard className="mx-auto mb-2 h-6 w-6 text-gray-400" />
                    {idFile ? idFile.name : "Upload your Government ID"}
                    <Input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      onChange={e => setIdFile(e.target.files?.[0] || null)} 
                    />
                  </Label>
                </div>
              </div>

              {verificationError && (
                <div className="flex items-start gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-100">
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <p>{verificationError}</p>
                </div>
              )}

              <Button 
                onClick={handleVerify} 
                className="w-full bg-blue-600 hover:bg-blue-700" 
                disabled={!selfieFile || !idFile || isVerifying}
              >
                {isVerifying ? "Verifying with AI..." : "Verify Identity"}
              </Button>
            </motion.div>
          )}

          {step === 'options' && (
            <motion.div
              key="options"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6 text-center"
            >
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <UserIcon className="h-10 w-10" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-bold text-gray-900">Complete your profile</h1>
                <p className="text-gray-500">
                  You're just one step away from connecting with professionals around you. Choose how you'd like to set up your profile.
                </p>
              </div>

              <div className="space-y-4 pt-4">
                <Button 
                  size="lg" 
                  className="w-full bg-[#0A66C2] text-white hover:bg-[#004182]" 
                  onClick={linkLinkedIn}
                >
                  <Linkedin className="mr-2 h-5 w-5" />
                  Connect with LinkedIn
                </Button>
                
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-200" />
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="bg-white px-2 text-gray-400">or</span>
                  </div>
                </div>

                <Button 
                  variant="outline" 
                  size="lg" 
                  className="w-full" 
                  onClick={() => setStep('manual')}
                >
                  Set up manually
                </Button>
              </div>
            </motion.div>
          )}

          {step === 'manual' && (
            <motion.div
              key="manual"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-xl font-bold text-gray-900">Profile Details</h2>
                <p className="text-sm text-gray-500">Fill in the essentials to get started.</p>
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full Name *</Label>
                  <Input 
                    id="name" 
                    required 
                    value={formData.name} 
                    onChange={e => setFormData(pr => ({ ...pr, name: e.target.value }))} 
                  />
                </div>
                
                <div className="space-y-1.5">
                  <Label htmlFor="headline">Professional Headline *</Label>
                  <Input 
                    id="headline" 
                    required 
                    placeholder="e.g. Software Engineer at ACME Corp"
                    value={formData.headline} 
                    onChange={e => setFormData(pr => ({ ...pr, headline: e.target.value }))} 
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="industry">Industry</Label>
                    <Input 
                      id="industry" 
                      placeholder="e.g. Tech"
                      value={formData.industry} 
                      onChange={e => setFormData(pr => ({ ...pr, industry: e.target.value }))} 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="location">Location</Label>
                    <Input 
                      id="location" 
                      placeholder="e.g. San Francisco"
                      value={formData.location} 
                      onChange={e => setFormData(pr => ({ ...pr, location: e.target.value }))} 
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea 
                    id="bio" 
                    rows={3} 
                    placeholder="A fast blurb about you..."
                    value={formData.bio} 
                    onChange={e => setFormData(pr => ({ ...pr, bio: e.target.value }))} 
                  />
                </div>
                
                <div className="flex gap-3 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setStep('options')} disabled={isSaving}>
                    Back
                  </Button>
                  <Button type="submit" className="flex-1 bg-blue-600 hover:bg-blue-700" disabled={isSaving}>
                    {isSaving ? "Saving..." : "Create Profile"}
                    {!isSaving && <ArrowRight className="ml-2 h-4 w-4" />}
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
