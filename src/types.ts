export interface UserProfile {
  id: string;
  name: string;
  picture?: string;
  email?: string;
  headline?: string;
  bio?: string;
  industry?: string;
  location?: string;
  experience?: Experience[];
  education?: Education[];
  skills?: string[];
  interests?: string[];
  linkedinId?: string;
  isVerified?: boolean;
}

export interface Experience {
  company: string;
  title: string;
  duration: string;
  description?: string;
}

export interface Education {
  school: string;
  degree: string;
  year: string;
}

export interface Match {
  id: string;
  users: string[];
  lastMessage?: string;
  lastMessageAt?: any;
  createdAt: any;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: any;
}

export interface Swipe {
  id: string;
  swiperId: string;
  swipedId: string;
  type: 'like' | 'pass';
  createdAt: any;
}
