#!/usr/bin/env bun
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateAumJsonSchema } from "../src/core/schema.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outPath = path.join(root, "liate.schema.json");

const schema = generateAumJsonSchema();
fs.writeFileSync(outPath, JSON.stringify(schema, null, 2) + "\n", "utf8");
console.log(`[build:schema] Generated ${path.relative(root, outPath)}`);
