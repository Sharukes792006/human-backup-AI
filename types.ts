
export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

export interface BigFiveProfile {
  openness: number;
  conscientiousness: number;
  extraversion: number;
  agreeableness: number;
  neuroticism: number;
}

export interface SentimentProfile {
  positive: number;
  neutral: number;
  negative: number;
}

export interface PersonalityProfile {
  bigFive: BigFiveProfile;
  sentiment: SentimentProfile;
  topics: string[];
  writingStyleSummary: string;
}

export interface WordData {
  text: string;
  value: number;
}
