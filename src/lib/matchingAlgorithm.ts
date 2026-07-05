import { UserProfile } from '../types';

export function calculateAdvancedMatchScore(
  candidate: UserProfile, 
  currentUser: UserProfile, 
  pastLikedProfiles: UserProfile[]
): number {
  let score = 0;

  // 1. Direct LinkedIn Data Overlap (Shared Industries)
  if (candidate.industry && currentUser.industry) {
    if (candidate.industry.toLowerCase() === currentUser.industry.toLowerCase()) {
      score += 20; // Strong signal for shared industry
    }
  }

  // 2. Direct Overlap (Shared Skills/Interests)
  const candidateSkills = new Set((candidate.skills || []).map(s => s.toLowerCase()));
  const candidateInterests = new Set((candidate.interests || []).map(i => i.toLowerCase()));

  const userSkills = (currentUser.skills || []).map(s => s.toLowerCase());
  const userInterests = (currentUser.interests || []).map(i => i.toLowerCase());

  let sharedSkills = 0;
  for (const skill of userSkills) {
    if (candidateSkills.has(skill)) sharedSkills++;
  }
  score += sharedSkills * 5; // 5 points per shared skill

  let sharedInterests = 0;
  for (const interest of userInterests) {
    if (candidateInterests.has(interest)) sharedInterests++;
  }
  score += sharedInterests * 5; // 5 points per shared interest

  // 3. Past User Interactions (Historical Preferences)
  if (pastLikedProfiles.length > 0) {
    const historicalIndustries: Record<string, number> = {};
    const historicalSkills: Record<string, number> = {};

    pastLikedProfiles.forEach(p => {
      if (p.industry) {
        const ind = p.industry.toLowerCase();
        historicalIndustries[ind] = (historicalIndustries[ind] || 0) + 1;
      }
      if (p.skills) {
        p.skills.forEach(s => {
          const sl = s.toLowerCase();
          historicalSkills[sl] = (historicalSkills[sl] || 0) + 1;
        });
      }
    });

    // Score based on historical industry affinity
    if (candidate.industry) {
      const indScore = historicalIndustries[candidate.industry.toLowerCase()] || 0;
      // Max out the historical boost, normalize by total liked profiles
      score += (indScore / pastLikedProfiles.length) * 15; 
    }

    // Score based on historical skill affinity
    if (candidate.skills) {
      let skillAffinityScore = 0;
      candidate.skills.forEach(s => {
        const sl = s.toLowerCase();
        if (historicalSkills[sl]) {
          skillAffinityScore += (historicalSkills[sl] / pastLikedProfiles.length) * 5;
        }
      });
      score += skillAffinityScore;
    }
  }

  // A tiny bit of randomness to avoid deterministic loops where the same users are always exactly tied
  score += Math.random() * 2;

  return score;
}
