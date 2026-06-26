#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PRESERVED_COLUMNS = [
  "matchupId",
  "enemyTeam",
  "mode",
  "room",
  "counterTeam",
  "baseWinRate",
  "minPowerRatio",
  "rank",
  "confidence",
  "killOrder",
  "notes",
  "source",
  "lastUpdated"
];

const REQUIRED_VALUE_COLUMNS = [
  "matchupId",
  "enemyTeam",
  "mode",
  "counterTeam",
  "minPowerRatio",
  "rank",
  "confidence",
  "killOrder",
  "source",
  "lastUpdated"
];
const OPTIONAL_NUMERIC_COLUMNS = new Set(["room", "baseWinRate"]);
const REQUIRED_NUMERIC_COLUMNS = new Set(["minPowerRatio", "rank"]);
const VALID_CONFIDENCE_VALUES = new Set(["very low", "low", "medium", "high"]);

function usage() {
  return [
    "Usage: node scripts/import-counters-csv.mjs <google-sheet-export.csv> [output.json]",
    "",
    "Default output: src/data/counters.json"
  ].join("\n");
}

export function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const char = csvText[index];
    const nextChar = csvText[index + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }

  if (inQuotes) {
    throw new Error("CSV contains an unclosed quoted value.");
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

function normalizeHeader(header) {
  return header.trim();
}

function formatRowNumber(rowIndex) {
  return rowIndex + 2;
}

function parseOptionalNumber(value) {
  if (value === "") return "";
  return Number(value);
}

function formatConfidence(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function convertCountersCsv(csvText) {
  const rows = parseCsv(csvText);
  const errors = [];

  if (rows.length === 0) {
    throw new Error("CSV is empty.");
  }

  const headers = rows[0].map(normalizeHeader);
  const headerIndexes = new Map(headers.map((header, index) => [header, index]));
  const missingColumns = PRESERVED_COLUMNS.filter((column) => !headerIndexes.has(column));

  if (missingColumns.length > 0) {
    errors.push(`Missing required column(s): ${missingColumns.join(", ")}`);
  }

  const counters = [];
  const seenMatchupIds = new Map();

  rows.slice(1).forEach((cells, bodyIndex) => {
    const rowNumber = formatRowNumber(bodyIndex);

    if (missingColumns.length > 0) {
      return;
    }

    if (cells.length !== headers.length) {
      errors.push(`Row ${rowNumber}: malformed row has ${cells.length} cells but expected ${headers.length}`);
      return;
    }

    const counter = Object.fromEntries(
      PRESERVED_COLUMNS.map((column) => {
        const value = cells[headerIndexes.get(column)] ?? "";
        return [column, value.trim()];
      })
    );

    REQUIRED_VALUE_COLUMNS.forEach((column) => {
      if (counter[column] === "") {
        errors.push(`Row ${rowNumber}: missing value for ${column}`);
      }
    });

    if (counter.matchupId !== "") {
      if (seenMatchupIds.has(counter.matchupId)) {
        errors.push(
          `Row ${rowNumber}: duplicate matchupId "${counter.matchupId}" also appears on row ${seenMatchupIds.get(counter.matchupId)}`
        );
      } else {
        seenMatchupIds.set(counter.matchupId, rowNumber);
      }
    }

    const normalizedConfidence = counter.confidence.toLowerCase();
    if (counter.confidence !== "" && !VALID_CONFIDENCE_VALUES.has(normalizedConfidence)) {
      errors.push(
        `Row ${rowNumber}: confidence "${counter.confidence}" must be one of very low, low, medium, or high`
      );
    } else {
      counter.confidence = formatConfidence(counter.confidence);
    }

    [...OPTIONAL_NUMERIC_COLUMNS, ...REQUIRED_NUMERIC_COLUMNS].forEach((column) => {
      const value = counter[column];
      if (value === "" && OPTIONAL_NUMERIC_COLUMNS.has(column)) {
        return;
      }

      const numericValue = Number(value);
      if (!Number.isFinite(numericValue)) {
        errors.push(`Row ${rowNumber}: ${column} "${value}" must be numeric`);
        return;
      }

      if (column === "rank" || column === "room") {
        if (!Number.isInteger(numericValue) || numericValue < 0) {
          errors.push(`Row ${rowNumber}: ${column} "${value}" must be a non-negative integer`);
          return;
        }
      } else if (numericValue <= 0) {
        errors.push(`Row ${rowNumber}: ${column} "${value}" must be greater than 0`);
        return;
      }

      counter[column] = parseOptionalNumber(value);
    });

    counters.push(counter);
  });

  if (errors.length > 0) {
    throw new Error(`Could not import counters CSV:\n- ${errors.join("\n- ")}`);
  }

  return counters;
}

async function main() {
  const [, , inputPath, outputPath = "src/data/counters.json"] = process.argv;

  if (!inputPath || inputPath === "--help" || inputPath === "-h") {
    console.log(usage());
    process.exit(inputPath ? 0 : 1);
  }

  const inputFile = resolve(inputPath);
  const outputFile = resolve(outputPath);
  const csvText = await readFile(inputFile, "utf8");
  const counters = convertCountersCsv(csvText);

  await mkdir(dirname(outputFile), { recursive: true });
  await writeFile(outputFile, `${JSON.stringify(counters, null, 2)}\n`);
  console.log(`Imported ${counters.length} counter matchup(s) to ${outputFile}`);
}

const executedPath = process.argv[1] ? resolve(process.argv[1]) : "";
const modulePath = fileURLToPath(import.meta.url);

if (executedPath === modulePath) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
