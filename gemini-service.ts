import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateVitestCode(fileName: string, fileContent: string) {
  const prompt = `
You are an expert software engineer specializing in testing.
Generate a comprehensive Vitest test suite for the following JavaScript/TypeScript file: "${fileName}".

File Content:
\`\`\`
${fileContent}
\`\`\`

Requirements:
1. Use Vitest (import { describe, it, expect, vi, beforeEach } from 'vitest').
2. Cover all major functions, edge cases, and error handling.
3. Use mocks (vi.mock) where appropriate for external dependencies.
4. The output should be ONLY the code for the test file, wrapped in a markdown code block.
5. If it's a React component, use '@testing-library/react' patterns if possible (assume it's available).
6. Ensure the imports are correct relative to the file being tested.
`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
  });

  const testCode = response.text;
  // Robustly extract code from markdown block or strip backticks if they remain
  const codeMatch = testCode?.match(/```(?:typescript|javascript|ts|js|tsx|jsx)?\s*([\s\S]*?)```/i);
  const cleanedCode = codeMatch ? codeMatch[1].trim() : testCode.replace(/^```[a-z]*\n/i, '').replace(/\n```$/g, '').trim();
  
  return cleanedCode;
}
