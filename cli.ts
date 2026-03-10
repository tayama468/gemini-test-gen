#!/usr/bin/env tsx
import { Command } from 'commander';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from "@google/genai";
// No change needed here if I merged the logic or kept it relative

// Load environment variables from .env file
dotenv.config();

const program = new Command();

program
  .name('gemini-test-gen')
  .description('Generate test code using Gemini AI')
  .version('1.0.0')
  .argument('[path]', 'File or directory to generate tests for')
  .option('-c, --config <path>', 'Path to configuration JSON file')
  .option('-o, --output <path>', 'Output file path (single file) or directory (multi-file)')
  .option('-f, --framework <name>', 'Testing framework (vitest, jest)', 'vitest')
  .option('-d, --dry-run', 'Print to console instead of saving to file')
  .option('-r, --recursive', 'Recursively scan directories', true)
  .action(async (inputPath, options) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('Error: GEMINI_API_KEY environment variable is not set.');
      process.exit(1);
    }

    let config: any = {
      targets: inputPath ? [inputPath] : [],
      framework: options.framework,
      outputDir: options.output,
      recursive: options.recursive,
      dryRun: options.dryRun
    };

    const defaultConfigPath = path.resolve('test-gen.config.json');
    const configPath = options.config ? path.resolve(options.config) : defaultConfigPath;

    try {
      const configContent = await fs.readFile(configPath, 'utf-8');
      const fileConfig = JSON.parse(configContent);
      config = { ...config, ...fileConfig };
      console.log(`Using configuration from: ${configPath}`);
    } catch (err: any) {
      if (options.config) {
        console.error(`Error loading config: ${err.message}`);
        process.exit(1);
      }
      // If no --config was provided and default file doesn't exist, just continue with CLI options
    }

    if (config.targets.length === 0) {
      console.error('Error: No target path or config file provided.');
      program.help();
      return;
    }

    const ai = new GoogleGenAI({ apiKey });

    for (const target of config.targets) {
      const absoluteTarget = path.resolve(target);
      const stats = await fs.stat(absoluteTarget);

      if (stats.isFile()) {
        await generateForFile(absoluteTarget, config, ai, path.dirname(absoluteTarget));
      } else if (stats.isDirectory()) {
        const files = await getFiles(absoluteTarget, config.recursive);
        console.log(`Found ${files.length} files in ${target}. Starting generation...`);
        
        for (const file of files) {
          try {
            await generateForFile(file, config, ai, absoluteTarget);
          } catch (err: any) {
            console.error(`Failed to generate for ${file}: ${err.message}`);
          }
        }
      }
    }
  });

async function getFiles(dir: string, recursive: boolean): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (recursive && !['node_modules', '.git', 'dist', '.next'].includes(entry.name)) {
        files.push(...(await getFiles(fullPath, recursive)));
      }
    } else if (entry.isFile()) {
      if (/\.(js|ts|jsx|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
        files.push(fullPath);
      }
    }
  }
  return files;
}

async function generateForFile(file: string, config: any, ai: any, baseDir: string) {
  try {
    const filePath = path.resolve(file);
    const content = await fs.readFile(filePath, 'utf-8');
    
    console.log(`Generating ${config.framework} tests for: ${file}...`);

    const prompt = `
You are an expert software engineer specializing in testing.
Generate a comprehensive ${config.framework} test suite for the following JavaScript/TypeScript file: "${file}".

File Content:
\`\`\`
${content}
\`\`\`

Requirements:
1. Use ${config.framework} patterns and imports.
2. Cover all major functions, edge cases, and error handling.
3. Use appropriate mocking utilities for ${config.framework}.
4. The output should be ONLY the code for the test file, wrapped in a markdown code block.
5. If it's a React component, use appropriate testing library patterns.
6. Ensure the imports are correct relative to the file being tested.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
    });

    const testCode = response.text;
    const codeMatch = testCode?.match(/```(?:typescript|javascript|ts|js|tsx|jsx)?\s*([\s\S]*?)```/i);
    let cleanedCode = codeMatch ? codeMatch[1].trim() : testCode.trim();
    cleanedCode = cleanedCode.replace(/^```[a-z]*\n/i, '').replace(/\n```$/g, '').trim();

    if (config.dryRun) {
      console.log(`\n--- Generated Test Code for ${file} ---\n`);
      console.log(cleanedCode);
      return;
    }

    const ext = path.extname(file);
    const relativePath = path.relative(baseDir, file);
    const testFileName = relativePath.replace(new RegExp(`\\${ext}$`), `.test${ext}`);
    
    let outputPath;
    if (config.outputDir) {
      outputPath = path.resolve(config.outputDir, testFileName);
    } else {
      outputPath = path.resolve(baseDir, testFileName);
    }

    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, cleanedCode, 'utf-8');
    console.log(`Successfully saved test to: ${outputPath}`);

  } catch (error: any) {
    throw new Error(`Error processing ${file}: ${error.message}`);
  }
}

program.parse();
