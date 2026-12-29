import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DuckDBInstance } from "@duckdb/node-api";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(currentDir, "recipes.duckdb");
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 8000);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ttf": "font/ttf"
};

const protectedCategories = new Set(["cooking_introduction", "cooking_culture"]);
let cachedPayload = null;
let dbInstancePromise = null;

async function getDbInstance() {
  if (!dbInstancePromise) {
    dbInstancePromise = DuckDBInstance.create(dbPath);
  }
  return dbInstancePromise;
}

async function loadFromDuckDb() {
  if (cachedPayload) return cachedPayload;
  const instance = await getDbInstance();
  const conn = await instance.connect();
  const recipeReader = await conn.runAndReadAll(
    "SELECT id, title, category, large_cat, sub_cat, type, thumb, paragraphs_json FROM recipes ORDER BY id"
  );
  const introReader = await conn.runAndReadAll(
    "SELECT sub_cat, intro_json FROM category_intros"
  );

  const recipes = recipeReader.getRows().map(row => ({
    id: row[0],
    title: row[1],
    category: row[2],
    largeCat: row[3],
    subCat: row[4],
    type: row[5],
    thumb: row[6],
    paragraphs: JSON.parse(row[7] || "[]")
  }));

  const categoryIntros = {};
  for (const row of introReader.getRows()) {
    categoryIntros[row[0]] = JSON.parse(row[1] || "[]");
  }

  conn.closeSync();
  cachedPayload = JSON.stringify({ recipes, categoryIntros });
  return cachedPayload;
}

async function deleteRecipeById(recipeId) {
  const instance = await getDbInstance();
  const conn = await instance.connect();
  try {
    const checkReader = await conn.runAndReadAll(
      "SELECT category FROM recipes WHERE id = $1",
      [recipeId]
    );
    const rows = checkReader.getRows();
    if (rows.length === 0) {
      return { status: 404, body: { error: "Recipe not found" } };
    }
    const category = rows[0][0];
    if (protectedCategories.has(category)) {
      return { status: 403, body: { error: "Built-in categories cannot be deleted" } };
    }
    await conn.run("DELETE FROM recipes WHERE id = $1", [recipeId]);
    cachedPayload = null;
    return { status: 200, body: { deletedId: recipeId } };
  } finally {
    conn.closeSync();
  }
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://localhost:${port}`);
  if (reqUrl.pathname === "/api/recipes" && req.method === "GET") {
    try {
      const payload = await loadFromDuckDb();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(payload);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: String(err) }));
    }
    return;
  }

  const deleteMatch = reqUrl.pathname.match(/^\/api\/recipes\/(\d+)$/);
  if (deleteMatch && req.method === "DELETE") {
    const recipeId = Number(deleteMatch[1]);
    if (!Number.isInteger(recipeId) || recipeId <= 0) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Invalid recipe id" }));
      return;
    }
    try {
      const result = await deleteRecipeById(recipeId);
      res.writeHead(result.status, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(result.body));
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: String(err) }));
    }
    return;
  }

  let relPath = decodeURIComponent(reqUrl.pathname);
  if (relPath === "/") relPath = "/index.html";
  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(currentDir, safePath);

  if (!filePath.startsWith(currentDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, host, () => {
  console.log(`yori server listening on http://${host}:${port}`);
});
