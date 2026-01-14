
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getTournamentInsights(totalMatches: number, totalPlayers: number, numGroups: number) {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are a professional badminton tournament organizer. 
      Generate 3 quick, concise "Pro Tips" for a tournament with:
      - ${numGroups} groups
      - ${totalPlayers} total players
      - ${totalMatches} scheduled matches
      
      Focus on court management, player hydration, and atmosphere. Keep tips under 15 words each.`,
    });
    
    return response.text;
  } catch (error) {
    console.error("AI Insight Error:", error);
    return null;
  }
}
