import admin from 'firebase-admin';
import * as fs from 'fs';

// Initialize with config since ADC may lack projectId
const configPath = './firebase-applet-config.json';
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

admin.initializeApp({
  projectId: config.projectId,
});

const db = admin.firestore();
// Use the configured database ID
db.settings({ databaseId: config.firestoreDatabaseId });

async function seed() {
  console.log('Seeding...');
  const users = [
    {
      id: 'mock_1',
      name: 'Sarah Chen',
      headline: 'Senior Product Designer at Figma',
      picture: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&q=80',
      email: 'sarah@example.com',
      industry: 'Design',
      location: 'San Francisco, CA',
      bio: 'Crafting pixel-perfect interfaces by day, exploring indie coffee shops by night. Looking to connect with other creative minds in the tech space.',
      linkedinId: 'mock_li_1'
    },
    {
      id: 'mock_2',
      name: 'Michael Rodriguez',
      headline: 'Software Engineer at Stripe',
      picture: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80',
      email: 'michael@example.com',
      industry: 'Engineering',
      location: 'New York, NY',
      bio: 'TypeScript enthusiast. Building scalable payments infrastructure. When I\'m not coding, I\'m probably bouldering or trying out new pasta recipes.',
      linkedinId: 'mock_li_2'
    },
    {
      id: 'mock_3',
      name: 'Elena Rostova',
      headline: 'Product Manager at Google',
      picture: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&q=80',
      email: 'elena@example.com',
      industry: 'Product Management',
      location: 'Seattle, WA',
      bio: 'Data-driven PM with a passion for user-centric products. I love hiking in the PNW and discussing tech strategy over a good IPA.',
      linkedinId: 'mock_li_3'
    },
    {
      id: 'mock_4',
      name: 'David Kim',
      headline: 'Venture Analyst at Sequoia',
      picture: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&q=80',
      email: 'david@example.com',
      industry: 'Venture Capital',
      location: 'Palo Alto, CA',
      bio: 'Always on the lookout for the next big thing. Let\'s talk about SaaS, AI, and the future of work. Avid tennis player.',
      linkedinId: 'mock_li_4'
    },
    {
      id: 'mock_5',
      name: 'Aisha Patel',
      headline: 'Data Scientist at Airbnb',
      picture: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
      email: 'aisha@example.com',
      industry: 'Data Science',
      location: 'London, UK',
      bio: 'Turning complex datasets into compelling stories. Passionate about ethical AI and machine learning. Always up for a museum trip.',
      linkedinId: 'mock_li_5'
    },
    {
      id: 'mock_6',
      name: 'James Wilson',
      headline: 'Marketing Director at Notion',
      picture: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&q=80',
      email: 'james@example.com',
      industry: 'Marketing',
      location: 'Austin, TX',
      bio: 'Growth hacker and community builder. I believe in the power of storytelling. Catch me at local concerts or running around Lady Bird Lake.',
      linkedinId: 'mock_li_6'
    }
  ];

  for (const user of users) {
    await db.collection('users').doc(user.id).set(user);
    console.log(`Created user ${user.id}`);
  }
  console.log('Done.');
}
seed().catch(console.error);
