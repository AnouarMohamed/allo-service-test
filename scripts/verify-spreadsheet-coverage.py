#!/usr/bin/env python3
"""Check that every row in the prestataire workbook names an executable test."""

import json
import re
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
WORKBOOK = ROOT / "Rapport_Tests_Prestataire_Allo_Service.xlsx"
MAPPING = ROOT / "tests/spreadsheet-coverage.json"
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def worksheet_rows(archive, sheet_number, shared_strings):
    xml = ET.fromstring(archive.read(f"xl/worksheets/sheet{sheet_number}.xml"))
    rows = []
    for row in xml.findall(".//m:sheetData/m:row", NS):
        cells = {}
        for cell in row.findall("m:c", NS):
            column = re.match(r"[A-Z]+", cell.attrib["r"]).group()
            value = cell.find("m:v", NS)
            inline = cell.find("m:is", NS)
            if cell.attrib.get("t") == "s" and value is not None:
                cells[column] = shared_strings[int(value.text)]
            elif inline is not None:
                cells[column] = "".join(t.text or "" for t in inline.findall(".//m:t", NS))
            elif value is not None:
                cells[column] = value.text
        rows.append(cells)
    return rows


with ZipFile(WORKBOOK) as archive:
    strings = []
    if "xl/sharedStrings.xml" in archive.namelist():
        strings_xml = ET.fromstring(archive.read("xl/sharedStrings.xml"))
        strings = [
            "".join(t.text or "" for t in item.findall(".//m:t", NS))
            for item in strings_xml.findall("m:si", NS)
        ]
    unit = [row for row in worksheet_rows(archive, 1, strings)[1:] if row.get("A")]
    integration = [row for row in worksheet_rows(archive, 2, strings)[1:] if row.get("A")]
    functional = []
    for row in worksheet_rows(archive, 3, strings)[1:]:
        if row.get("A") == "TOTAL":
            break
        if row.get("A"):
            functional.append(row)

mapping = json.loads(MAPPING.read_text(encoding="utf-8"))
for kind, rows, status_column, prefix in (
    ("unit", unit, "E", "U"),
    ("integration", integration, "E", "I"),
    ("functional", functional, "B", "F"),
):
    ids = {f"{prefix}{index:02d}" for index in range(1, len(rows) + 1)}
    if any(row.get(status_column) != "OK" for row in rows):
        raise SystemExit(f"{kind}: one or more workbook rows are not marked OK")
    if kind != "functional" and set(mapping[kind]) != ids:
        raise SystemExit(f"{kind}: workbook rows and mapped test IDs differ")
    if kind != "functional" and len({mapping["methods"][alias] for alias in mapping[kind].values()}) != len(rows):
        raise SystemExit(f"{kind}: each workbook row needs its own PHPUnit test")

for kind, rows in (("unit", unit), ("integration", integration)):
    prefix = "U" if kind == "unit" else "I"
    for index, row in enumerate(rows, 1):
        alias = mapping[kind][f"{prefix}{index:02d}"]
        path, case = mapping["methods"][alias].split("#", 1)
        method, _, dataset = case.partition("@")
        source = (ROOT / path).read_text(encoding="utf-8")
        if not re.search(rf"\bfunction\s+{re.escape(method)}\s*\(", source):
            raise SystemExit(f"{prefix}{index:02d}: missing {path}#{method}")
        if kind == "unit":
            if (Path(path).stem != row["C"] or method != row["D"].split("(", 1)[0]):
                raise SystemExit(f"{prefix}{index:02d}: class or method disagrees with workbook")
            if dataset:
                name = f"{dataset} {row['A']}::{row['B']}"
                if f"'{name}' =>" not in source:
                    raise SystemExit(f"{prefix}{index:02d}: data set disagrees with workbook")
            if not re.search(rf"#\[Group\('spreadsheet-unit'\)\](?:\s+#\[[^\]]+\])*\s+public function\s+{re.escape(method)}\s*\(", source):
                raise SystemExit(f"{prefix}{index:02d}: unit test is not in the spreadsheet group")
        else:
            parts = [re.sub(r"[^A-Za-z0-9]", "", row[column]) for column in "ABCD"]
            expected_method = f"test_i{index:02d}_" + "_".join(parts)
            if method != expected_method:
                raise SystemExit(f"{prefix}{index:02d}: method name disagrees with workbook")
            label = f"{prefix}{index:02d}: " + " | ".join(row[column] for column in "ABCD")
            attribute = f"#[TestDox({json.dumps(label, ensure_ascii=False)})]"
            if not re.search(rf"{re.escape(attribute)}\s+public function\s+{re.escape(method)}\s*\(", source):
                raise SystemExit(f"{prefix}{index:02d}: PHPUnit display name disagrees with workbook")

unit_runner = (ROOT / "Allo-Service-backend/tests/run-spreadsheet-unit.sh").read_text(encoding="utf-8")
unit_cases = re.search(r"done <<'SPREADSHEET_ROWS'\n(.*?)\nSPREADSHEET_ROWS", unit_runner, re.DOTALL)
if not unit_cases or len(unit_cases.group(1).splitlines()) != len(unit):
    raise SystemExit("unit: runner needs exactly one line per workbook row")
for index, (row, line) in enumerate(zip(unit, unit_cases.group(1).splitlines()), 1):
    case_id = f"U{index:02d}"
    actual_id, actual_filter, actual_label = line.split("~", 2)
    _, target = mapping["methods"][mapping["unit"][case_id]].split("#", 1)
    method, _, dataset = target.partition("@")
    expected_filter = f"{dataset} {row['A']}::{row['B']}" if dataset else method
    expected_label = f"{case_id}: " + " | ".join(row[column] for column in "ABCD")
    if (actual_id, actual_filter, actual_label) != (case_id, expected_filter, expected_label):
        raise SystemExit(f"{case_id}: runner order or label disagrees with workbook")

integration_source = (ROOT / "Allo-Service-backend/tests/Feature/PrestataireSpreadsheetIntegrationTest.php").read_text(encoding="utf-8")
integration_methods = re.findall(r"public function (test_i\d{2}_[A-Za-z0-9_]+)\(", integration_source)
expected_methods = [mapping["methods"][mapping["integration"][f"I{index:02d}"]].split("#", 1)[1]
                    for index in range(1, len(integration) + 1)]
if integration_methods != expected_methods:
    raise SystemExit("integration: test methods must appear in workbook order")

steps = Counter()
step_names = {}
for path in (ROOT / "Allo-Service-frontend/e2e").glob("*.spec.js"):
    for case_id, name in re.findall(r"test\.step\(['\"](F\d{2})\s+([^'\"]+)['\"]", path.read_text(encoding="utf-8")):
        steps[case_id] += 1
        step_names[case_id] = name
expected = {f"F{index:02d}" for index in range(1, len(functional) + 1)}
if set(steps) != expected or any(count != 1 for count in steps.values()):
    raise SystemExit("functional: every workbook row needs exactly one browser test.step")
for index, row in enumerate(functional, 1):
    case_id = f"F{index:02d}"
    if step_names[case_id] != row["A"]:
        raise SystemExit(f"{case_id}: browser step name disagrees with workbook")

print(f"Mapped and marked OK: {len(unit)} unit, {len(integration)} integration, "
      f"{len(functional)} functional rows ({len(unit) + len(integration) + len(functional)} total).")
