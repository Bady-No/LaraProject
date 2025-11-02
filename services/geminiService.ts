// Fix: Importing necessary modules from @google/genai and local types.
import { GoogleGenAI, Type } from '@google/genai';
import { ParsedSearchQuery } from '../types';

// Fix: Initializing the GoogleGenAI client as per the coding guidelines.
// The API key is assumed to be available in the execution environment via process.env.API_KEY.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

// Fix: Defining the JSON schema for the expected response from the Gemini API.
const schema = {
  type: Type.OBJECT,
  properties: {
    category: {
      type: Type.STRING,
      description: 'The primary category of the search (e.g., "restaurant", "hotel", "gym", "barbershop", "carpentry"). If not specified, return null.',
    },
    status: {
      type: Type.STRING,
      description: 'Any status modifiers like "open now" or "verified". If none, return null.',
    },
    location: {
      type: Type.STRING,
      description: 'Any location modifiers like "near me" or "downtown". If none, return null.',
    },
    keywords: {
      type: Type.ARRAY,
      description: 'A list of other specific keywords from the query (e.g., "seafood", "pool", "cheap").',
      items: {
        type: Type.STRING,
      },
    },
  },
  // All properties are required in the JSON response, even if their value is null or an empty array.
  required: ['category', 'status', 'location', 'keywords'],
};


export async function parseSearchQuery(query: string): Promise<ParsedSearchQuery> {
  // Fallback to basic keyword search if the query is empty or API key is not set.
  if (!query.trim() || !process.env.API_KEY) {
    console.warn("Gemini API key not configured or query is empty. Falling back to basic keyword search.");
    return {
      category: null,
      status: null,
      location: null,
      keywords: query.split(' ').filter(k => k.length > 2),
    };
  }

  try {
    // Fix: Using the recommended 'gemini-2.5-flash' model for this task.
    const model = 'gemini-2.5-flash';

    const systemInstruction = `You are a helpful search query parser for a city guide app for Larache, Morocco.
Your task is to analyze the user's search query and extract key information into a JSON format.
The query can be in English, French, or Arabic.
Identify the main category (e.g., restaurant, hotel, beach, landmark, cafe, shop, pharmacy, bank, gym, barbershop, carpentry, aluminum, car_rental, bakery, catering, wedding_hall, mechanic, gaming).
Identify any status keywords (e.g., 'open now', 'verified').
Identify any location keywords (e.g., 'near me', 'downtown').
Extract all other relevant keywords.
If a field is not present in the query, its value should be null for strings or an empty array for lists.
For example, if the query is "open seafood restaurants near me", the output should be:
{ "category": "restaurant", "status": "open now", "location": "near me", "keywords": ["seafood"] }
Another example, for "أفضل مقهى في وسط المدينة", the output should be:
{ "category": "cafe", "status": null, "location": "downtown", "keywords": ["أفضل"] }
Another example, for "hôtels avec piscine", the output should be:
{ "category": "hotel", "status": null, "location": null, "keywords": ["piscine"] }
Final example, for just "beach", the output should be:
{ "category": "beach", "status": null, "location": null, "keywords": [] }
`;
    
    // Fix: Calling the Gemini API using ai.models.generateContent with the correct parameters.
    const response = await ai.models.generateContent({
        model: model,
        contents: query,
        config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            responseSchema: schema,
            temperature: 0,
        },
    });

    // Fix: Extracting the text response and parsing it as JSON.
    const text = response.text.trim();
    const parsedJson = JSON.parse(text);

    // Validate the parsed JSON against our interface for type safety.
    const result: ParsedSearchQuery = {
      category: parsedJson.category || null,
      status: parsedJson.status || null,
      location: parsedJson.location || null,
      keywords: Array.isArray(parsedJson.keywords) ? parsedJson.keywords : [],
    };
    
    return result;

  } catch (error) {
    console.error("Error parsing search query with Gemini:", error);
    // Provide a fallback to basic keyword splitting if the API call fails.
    return {
      category: null,
      status: null,
      location: null,
      keywords: query.split(' ').filter(k => k.length > 2),
    };
  }
}