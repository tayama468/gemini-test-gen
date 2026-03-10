import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API to list files in the repository (parent directory)
  app.get("/api/files", async (req, res) => {
    try {
      const files = await getFiles(REPO_ROOT);
      res.json(files);
    } catch (error) {
      res.status(500).json({ error: "Failed to list files" });
    }
  });

  // API to read a specific file
  app.get("/api/file-content", async (req, res) => {
    const filePath = req.query.path as string;
    if (!filePath) return res.status(400).json({ error: "Path is required" });

    try {
      const absolutePath = path.resolve(REPO_ROOT, filePath);
      // Security: ensure path is within repo root
      if (!absolutePath.startsWith(REPO_ROOT)) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const content = await fs.readFile(absolutePath, "utf-8");
      res.json({ content });
    } catch (error) {
      res.status(500).json({ error: "Failed to read file" });
    }
  });

  // API to save generated test
  app.post("/api/save-test", async (req, res) => {
    const { path: filePath, content } = req.body;
    try {
      const absolutePath = path.resolve(REPO_ROOT, filePath);
      if (!absolutePath.startsWith(REPO_ROOT)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      // Don't allow saving inside the tools directory itself if we want it to be "independent"
      if (absolutePath.startsWith(__dirname)) {
        // Optional: allow it if the user really wants to test the tool itself
      }

      await fs.mkdir(path.dirname(absolutePath), { recursive: true });
      await fs.writeFile(absolutePath, content, "utf-8");
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to save test" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      root: __dirname, // Set Vite root to the tools directory
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Tool server running on http://localhost:${PORT}`);
    console.log(`Scanning repository at: ${REPO_ROOT}`);
  });
}

async function getFiles(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const res = path.resolve(dir, entry.name);
      if (
        entry.name === "node_modules" ||
        entry.name === ".git" ||
        entry.name === "dist" ||
        entry.name === ".next" ||
        entry.name === "tools" // Skip the tools directory itself
      ) {
        return [];
      }
      return entry.isDirectory() ? getFiles(res) : res;
    })
  );
  return files.flat().map(f => path.relative(REPO_ROOT, f));
}

startServer();
